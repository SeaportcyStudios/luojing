import { webview } from '@kit.ArkWeb';
import { window } from '@kit.ArkUI';
import { sensor } from '@kit.SensorServiceKit';
import { vibrator } from '@kit.SensorServiceKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError, pasteboard } from '@kit.BasicServicesKit';
import { common, Want } from '@kit.AbilityKit';
import { fileIo, fileUri } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { systemShare } from '@kit.ShareKit';
import { uniformTypeDescriptor as utd } from '@kit.ArkData';

const DOMAIN = 0x0000;
const TAG = 'Luojing';

/**
 * 传感器桥：供网页通过 HarmonySensor.start() / stop() 调用
 * 网页侧 compass.js 会优先找 window.HarmonySensor
 */
class SensorBridge {
  private onStart: () => void;
  private onStop: () => void;
  private onStartMotion: () => void;
  private onStopMotion: () => void;
  private onConsent: (granted: boolean) => void;

  constructor(
    onStart: () => void,
    onStop: () => void,
    onStartMotion: () => void,
    onStopMotion: () => void,
    onConsent: (granted: boolean) => void
  ) {
    this.onStart = onStart;
    this.onStop = onStop;
    this.onStartMotion = onStartMotion;
    this.onStopMotion = onStopMotion;
    this.onConsent = onConsent;
  }

  start(): void {
    this.onStart();
  }

  stop(): void {
    this.onStop();
  }

  startMotion(): void {
    this.onStartMotion();
  }

  stopMotion(): void {
    this.onStopMotion();
  }

  /** 页面隐私同意状态；未同意时 Index 会拒绝启动任何传感器。 */
  setConsent(granted: boolean): void {
    this.onConsent(granted);
  }
}

/** 外壳桥：返回值栈/分享的调用 */
class ShellApi {
  private onFinish: () => void;
  private onShare: (base64: string, name: string) => boolean;

  constructor(onFinish: () => void, onShare: (base64: string, name: string) => boolean) {
    this.onFinish = onFinish;
    this.onShare = onShare;
  }

  finishApp(): void {
    this.onFinish();
  }

  shareImage(base64: string, name: string): boolean {
    return this.onShare(base64, name);
  }

  saveImage(base64: string, name: string): boolean {
    return this.onShare(base64, name);
  }

  available(): boolean {
    return true;
  }
}

/** 触感桥 */
class HapticsApi {
  private onVibrate: (timingsJson: string) => boolean;

  constructor(onVibrate: (timingsJson: string) => boolean) {
    this.onVibrate = onVibrate;
  }

  vibrate(timingsJson: string): boolean {
    return this.onVibrate(timingsJson);
  }

  available(): boolean {
    return true;
  }
}

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private privacyConsent: boolean = false;
  private sensorOn: boolean = false;
  private motionOn: boolean = false;
  private lastEmit: number = 0;
  private lastMotionEmit: number = 0;
  private bridge: SensorBridge = new SensorBridge(
    () => this.startCompass(),
    () => this.stopCompass(),
    () => this.startMotion(),
    () => this.stopMotion(),
    (granted: boolean) => this.setPrivacyConsent(granted)
  );
  private abilityCtx: common.UIAbilityContext | null = null;
  private bgHandler: () => void = () => {
    this.stopCompass();
    this.stopMotion();
  };
  private shellApi: ShellApi = new ShellApi(
    () => this.finishApp(),
    (base64: string, name: string): boolean => this.shareImageBase64(base64, name)
  );
  private hapticsApi: HapticsApi = new HapticsApi(
    (timingsJson: string): boolean => this.vibrateJson(timingsJson)
  );

  aboutToAppear(): void {
    try {
      this.abilityCtx = this.getUIContext().getHostContext() as common.UIAbilityContext;
    } catch (e) {
      this.abilityCtx = null;
    }
    /* 兜底：某些版本 getHostContext 可能返回空，退回旧 API（已废弃但仍可用） */
    if (!this.abilityCtx) {
      try {
        this.abilityCtx = getContext(this) as common.UIAbilityContext;
      } catch (e2) {
        this.abilityCtx = null;
      }
    }
    hilog.info(DOMAIN, TAG, 'aboutToAppear ctx=' + (this.abilityCtx ? 'ok' : 'null'));
    if (this.abilityCtx) {
      try {
        this.abilityCtx.eventHub.on('luojing:background', this.bgHandler);
      } catch (e) {
        hilog.warn(DOMAIN, TAG, 'subscribe background failed');
      }
    }
    /* 键盘高度上报：网页侧 pandas/日期选择器据此平滑抬起，避免被键盘遮住。
       鸿蒙这里是"区域变化"回调（非逐帧），网页用 __imeSmooth 自己做补间。 */
    if (this.abilityCtx) {
      window.getLastWindow(this.abilityCtx).then((win: window.Window) => {
        win.on('avoidAreaChange', (data: window.AvoidAreaOptions) => {
          if (data.type !== window.AvoidAreaType.TYPE_KEYBOARD) {
            return;
          }
          try {
            const hPx = data.area.bottomRect.height;
            const hVp = px2vp(hPx);
            this.controller.runJavaScript(`window.__imeSmooth && window.__imeSmooth(${hVp});`);
          } catch (e) {
            hilog.warn(DOMAIN, TAG, 'ime push failed');
          }
        });
      }).catch((err: Error) => {
        hilog.warn(DOMAIN, TAG, 'getLastWindow failed: %{public}s', err.message);
      });
    }
  }

  /** 结束 App（返回栈已经空了） */
  private finishApp(): void {
    try {
      const ctx = this.abilityCtx ?? (this.getUIContext().getHostContext() as common.UIAbilityContext);
      ctx.terminateSelf();
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'terminateSelf failed');
    }
  }

  /** 把 Canvas 出图（base64 PNG）写到 cache 并交给系统分享面板 */
  private shareImageBase64(base64: string, name: string): boolean {
    let ctx = this.abilityCtx;
    if (!ctx) {
      try {
        ctx = getContext(this) as common.UIAbilityContext;
        this.abilityCtx = ctx;
      } catch (e) {
        ctx = null;
      }
    }
    hilog.info(DOMAIN, TAG, 'shareImage called, ctx=' + (ctx ? 'ok' : 'null') + ', len=' + (base64 ? base64.length : 0));
    if (!ctx) {
      return false;
    }
    try {
      const idx = base64.indexOf('base64,');
      const raw = idx >= 0 ? base64.substring(idx + 7) : base64;
      const helper = new util.Base64Helper();
      const bytes = helper.decodeSync(raw);
      const dir = ctx.cacheDir + '/share';
      /* mkdirSync 在目录已存在时会抛 13900015(File exists)，分享第二次就会失败 */
      try {
        if (!fileIo.accessSync(dir)) {
          fileIo.mkdirSync(dir, true);
        }
      } catch (e) {
        try { fileIo.mkdirSync(dir, true); } catch (e2) {}
      }
      const safe = (name || 'luojing.png').replace(/[\\/:*?"<>|]/g, '_');
      const path = dir + '/' + safe;
      const file = fileIo.openSync(path, fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC);
      fileIo.writeSync(file.fd, bytes.buffer as ArrayBuffer);
      fileIo.closeSync(file);
      hilog.info(DOMAIN, TAG, 'shareImage saved: ' + path);

      const data = new systemShare.SharedData({
        utd: utd.UniformDataType.PNG,
        uri: fileUri.getUriFromPath(path)
      });
      hilog.info(DOMAIN, TAG, 'shareImage uri: ' + fileUri.getUriFromPath(path));
      const controller = new systemShare.ShareController(data);
      controller.show(ctx, {
        previewMode: systemShare.SharePreviewMode.DETAIL,
        selectionMode: systemShare.SelectionMode.SINGLE
      }).then(() => {
        hilog.info(DOMAIN, TAG, 'share shown');
      }).catch((err: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'share failed: ' + err.code + ' ' + err.message);
      });
      return true;
    } catch (e) {
      const err = e as BusinessError;
      hilog.error(DOMAIN, TAG, 'shareImage exception: ' + err.code + ' ' + err.message);
      return false;
    }
  }

  /** 系统返回键：先交给网页的返回栈处理，空栈时网页会调 HarmonyShell.finishApp() */
  onBackPress(): boolean {
    try {
      this.controller.runJavaScript("window.__onNativeBack && window.__onNativeBack();");
    } catch (e) {
      this.finishApp();
    }
    return true;
  }

  /** 触感桥的 JS 入口（供 registerJavaScriptProxy 使用） */
  private vibrateJson(timingsJson: string): boolean {
    hilog.info(DOMAIN, TAG, 'haptic ' + timingsJson);
    try {
      const arr: number[] = JSON.parse(timingsJson || '[]');
      this.vibratePattern(arr);
      return true;
    } catch (e) {
      return false;
    }
  }

  /** 注册全部 JS 桥；注册后 refresh 一次，确保页面加载后可用 */
  private registerBridges(): void {
    try {
      this.controller.registerJavaScriptProxy(
        this.bridge, 'HarmonySensor', ['start', 'stop', 'startMotion', 'stopMotion', 'setConsent']
      );
      this.controller.registerJavaScriptProxy(
        this.shellApi,
        'HarmonyShell',
        ['finishApp', 'shareImage', 'saveImage', 'available']
      );
      this.controller.registerJavaScriptProxy(
        this.hapticsApi,
        'HarmonyHaptics',
        ['vibrate', 'available']
      );
      hilog.info(DOMAIN, TAG, 'bridges registered');
      /* 若注册发生在页面加载之后，需要刷新一次才注入到 JS 环境 */
      this.controller.refresh();
    } catch (e) {
      const err = e as BusinessError;
      hilog.error(DOMAIN, TAG, 'registerBridges failed: ' + err.code + ' ' + err.message);
    }
  }

  private setPrivacyConsent(granted: boolean): void {
    this.privacyConsent = !!granted;
    if (!this.privacyConsent) {
      this.stopCompass();
      this.stopMotion();
    }
  }

  /** 开始读向：12Hz 节流后把角度推给网页。仅方向传感器，不启动加速度计。 */
  private startCompass(): void {
    if (!this.privacyConsent) return;
    if (this.sensorOn) {
      return;
    }
    this.sensorOn = true;

    try {
      sensor.on(sensor.SensorId.ORIENTATION, (data: sensor.OrientationResponse) => {
        const now = Date.now();
        if (now - this.lastEmit < 80) {
          return;
        }
        this.lastEmit = now;

        // alpha：绕 Z 轴角度（弧度），0=北，顺时针为正
        let deg = (data.alpha * 180) / Math.PI;
        if (deg < 0) {
          deg += 360;
        }
        deg = Math.round(deg * 10) / 10;

        // beta/gamma：前后俯仰与左右侧倾（度），背景盘陀螺倾斜用
        let beta = (data.beta * 180) / Math.PI;
        let gamma = (data.gamma * 180) / Math.PI;
        beta = Math.round(beta * 10) / 10;
        gamma = Math.round(gamma * 10) / 10;

        try {
          this.controller.runJavaScript(
            `window.__onCompass && window.__onCompass(${deg});` +
            `window.__onTilt && window.__onTilt(${beta},${gamma});`
          );
        } catch (e) {
          hilog.warn(DOMAIN, TAG, 'runJavaScript failed');
        }
      }, { interval: 50000000 });   // 50ms
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(DOMAIN, TAG, 'orientation sensor.on failed: %{public}s', e.message);
      this.sensorOn = false;
    }
  }

  /** 摇一摇专用的加速度计；与罗盘方向传感器分开，避免后台占用 */
  private startMotion(): void {
    if (!this.privacyConsent) return;
    if (this.motionOn) {
      return;
    }
    this.motionOn = true;
    try {
      sensor.on(sensor.SensorId.ACCELEROMETER, (data: sensor.AccelerometerResponse) => {
        const now = Date.now();
        if (now - this.lastMotionEmit < 60) {
          return;
        }
        this.lastMotionEmit = now;
        try {
          this.controller.runJavaScript(
            `window.__onMotion && window.__onMotion(${data.x},${data.y},${data.z});`
          );
        } catch (e) {
        }
      }, { interval: 40000000 });   // 40ms
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'accelerometer unavailable');
      this.motionOn = false;
    }
  }

  private stopCompass(): void {
    if (!this.sensorOn) {
      return;
    }
    this.sensorOn = false;
    try {
      sensor.off(sensor.SensorId.ORIENTATION);
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'orientation sensor.off failed');
    }
  }

  private stopMotion(): void {
    if (!this.motionOn) {
      return;
    }
    this.motionOn = false;
    try {
      sensor.off(sensor.SensorId.ACCELEROMETER);
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'accelerometer sensor.off failed');
    }
  }

  aboutToDisappear(): void {
    this.stopCompass();
    this.stopMotion();
    try {
      if (this.abilityCtx) {
        this.abilityCtx.eventHub.off('luojing:background', this.bgHandler);
      }
    } catch (e) {}
  }

  onPageHide(): void {
    this.stopCompass();
    this.stopMotion();
  }

  /** 按毫秒数组播放震动（偶数位震动、奇数位间隔），与 Web Vibration API 一致 */
  private vibratePattern(arr: number[]) {
    if (!arr || arr.length === 0) {
      return;
    }
    let delay = 0;
    for (let i = 0; i < arr.length; i++) {
      const dur = arr[i];
      if (i % 2 === 0 && dur > 0) {
        setTimeout(() => {
          try {
            vibrator.startVibration({
              type: 'time',
              duration: Math.min(Math.max(dur, 1), 1000)
            }, { id: 0, usage: 'unknown' }).catch(() => {});
          } catch (e) {
          }
        }, delay);
      }
      delay += dur;
    }
  }

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .imageAccess(true)
        .databaseAccess(true)
        .mixedMode(MixedMode.All)
        .cacheMode(CacheMode.Default)
        /* 多个 JS 桥改用 controller.registerJavaScriptProxy 注册：
           同一个 Web 上链式写多个 javaScriptProxy 只有最后一个生效（实测 HarmonyShell=undefined）。 */
        .onControllerAttached(() => {
          this.registerBridges();
        })
        /* 外部链接（http/https）一律交给系统浏览器。
           不拦的话 WebView 会在应用内尝试导航，壳没有目标容器 → 黑屏且无法返回。 */
        .onLoadIntercept((event) => {
          const url = event.data.getRequestUrl();
          if (url.indexOf('http://') === 0 || url.indexOf('https://') === 0) {
            this.openExternal(url);
            return true;
          }
          return false;
        })
        /* target="_blank" / window.open 走这里，同样转外部浏览器 */
        .onWindowNew((event) => {
          const url = event.targetUrl;
          if (url && (url.indexOf('http://') === 0 || url.indexOf('https://') === 0)) {
            this.openExternal(url);
          }
          return true;
        })
        .onPageEnd(() => {
          hilog.info(DOMAIN, TAG, 'page loaded');
        })
        .onErrorReceive((event) => {
          hilog.error(DOMAIN, TAG, 'web error');
        })
        .width('100%')
        .height('100%')
        .backgroundColor('#0C0A08')
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#0C0A08')
  }

  /** 用系统浏览器打开外部链接；没有可接的应用就复制到剪贴板 */
  private openExternal(url: string): void {
    const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
    if (!ctx) {
      hilog.error(DOMAIN, TAG, 'no host context');
      this.copyToClipboard(url);
      return;
    }
    const fail = (reason: string) => {
      hilog.warn(DOMAIN, TAG, 'open failed (%{public}s), fallback to clipboard', reason);
      this.copyToClipboard(url);
    };
    if (typeof ctx.openLink === 'function') {
      ctx.openLink(url)
        .then(() => hilog.info(DOMAIN, TAG, 'link opened externally'))
        .catch((err: BusinessError) => {
          hilog.error(DOMAIN, TAG, 'openLink failed: %{public}s', err.message);
          this.openViaWant(url, ctx, fail);
        });
    } else {
      this.openViaWant(url, ctx, fail);
    }
  }

  /** 退路：显式 Want 交给可浏览的应用 */
  private openViaWant(url: string, ctx: common.UIAbilityContext, onFail: (r: string) => void): void {
    try {
      const want: Want = {
        action: 'ohos.want.action.viewData',
        entities: ['entity.system.browsable'],
        uri: url,
        type: 'text/html'
      };
      ctx.startAbility(want)
        .then(() => hilog.info(DOMAIN, TAG, 'want opened external'))
        .catch((err: BusinessError) => {
          hilog.error(DOMAIN, TAG, 'want failed: %{public}s', err.message);
          onFail(err.message);
        });
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(DOMAIN, TAG, 'openViaWant error: %{public}s', e.message);
      onFail(e.message);
    }
  }

  /** 兜底：没有浏览器可接时，把链接复制到剪贴板并提示 */
  private copyToClipboard(url: string): void {
    try {
      const data = pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, url);
      pasteboard.getSystemPasteboard().setData(data).then(() => {
        hilog.info(DOMAIN, TAG, 'url copied to clipboard');
        this.toast('链接已复制到剪贴板');
      }).catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'clipboard failed: %{public}s', err.message);
      });
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(DOMAIN, TAG, 'copy error: %{public}s', e.message);
    }
  }

  private toast(msg: string): void {
    try {
      this.getUIContext().getPromptAction().showToast({ message: msg, duration: 2000 });
    } catch (err) {
      hilog.warn(DOMAIN, TAG, 'toast failed');
    }
  }
}

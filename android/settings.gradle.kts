pluginManagement {
    repositories {
        // 只走国内镜像。留 google()/gradlePluginPortal() 会回退到直连，
        // 一旦那边不通，Gradle 会一直挂着等元数据清单，表现就是「没反应」。
        maven("https://maven.aliyun.com/repository/gradle-plugin")
        maven("https://maven.aliyun.com/repository/google")
        maven("https://maven.aliyun.com/repository/public")
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        maven("https://maven.aliyun.com/repository/google")
        maven("https://maven.aliyun.com/repository/public")
    }
}

rootProject.name = "luojing"
include(":app")

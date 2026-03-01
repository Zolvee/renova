// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "RenovaFormCamera",
    platforms: [.iOS(.v15)],
    products: [
        .library(
            name: "RenovaFormCamera",
            targets: ["FormCameraPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")
    ],
    targets: [
        .target(
            name: "FormCameraPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm")
            ],
            path: "ios/Sources/FormCameraPlugin"),
        .testTarget(
            name: "FormCameraPluginTests",
            dependencies: ["FormCameraPlugin"],
            path: "ios/Tests/FormCameraPluginTests")
    ]
)

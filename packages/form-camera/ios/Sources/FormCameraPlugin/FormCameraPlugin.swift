import AVFoundation
import Capacitor
import Foundation
import UIKit

@objc(FormCameraPlugin)
public class FormCameraPlugin: CAPPlugin, CAPBridgedPlugin {

  public let identifier = "FormCameraPlugin"
  public let jsName = "FormCamera"

  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "echo", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
  ]

  private var presentedVC: UIViewController?

  @objc func start(_ call: CAPPluginCall) {
    let cam = (call.getString("camera") ?? "front").lowercased()
    let position: AVCaptureDevice.Position = (cam == "back") ? .back : .front

    DispatchQueue.main.async {
      let vc = FormCameraViewController()
      vc.cameraPosition = position
      vc.modalPresentationStyle = .fullScreen
      self.presentedVC = vc
      self.bridge?.viewController?.present(vc, animated: true)
      call.resolve()
    }
  }

  @objc func stop(_ call: CAPPluginCall) {
    DispatchQueue.main.async {
      self.presentedVC?.dismiss(animated: true)
      self.presentedVC = nil
      call.resolve(["stopped": true])
    }
  }
}

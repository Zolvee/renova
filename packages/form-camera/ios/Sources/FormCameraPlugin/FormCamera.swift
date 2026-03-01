import Foundation

@objc public class FormCamera: NSObject {
  @objc public func echo(_ value: String) -> String {
    print(value)
    return value
  }
}

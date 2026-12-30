import AppKit
import WebKit
class D: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
  var v: WKWebView!
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    print(m.body); fflush(stdout)
    if "\(m.body)" == "END" { v.takeSnapshot(with: nil) { i, _ in if let t = i?.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: "a-left.png")) }; exit(0) } }
  }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("load failed", e) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("PAGE PROCESS DIED") }
}
let app = NSApplication.shared; app.setActivationPolicy(.regular)
let d = D(); let conf = WKWebViewConfiguration(); conf.userContentController.add(d, name: "say")
let win = NSWindow(contentRect: NSRect(x: 200, y: 200, width: 400, height: 400), styleMask: [.titled], backing: .buffered, defer: false)
d.v = WKWebView(frame: win.contentView!.bounds, configuration: conf); d.v.navigationDelegate = d
win.contentView!.addSubview(d.v); win.makeKeyAndOrderFront(nil); app.activate(ignoringOtherApps: true)
d.v.load(URLRequest(url: URL(string: "http://127.0.0.1:4400/probe/index.html")!))
DispatchQueue.main.asyncAfter(deadline: .now() + 90) { print("GAVE UP"); exit(2) }
app.run()

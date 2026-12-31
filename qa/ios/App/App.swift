import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate, WKScriptMessageHandler {
    var window: UIWindow?
    let report = UILabel()
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "qa")
        let web = WKWebView(frame: .zero, configuration: config)
        let root = UIViewController()
        root.view.backgroundColor = .white
        report.accessibilityIdentifier = "audio-report"
        report.text = "loading"
        report.font = .monospacedSystemFont(ofSize: 10, weight: .regular)
        report.textColor = .black
        for item in [report, web] {
            item.translatesAutoresizingMaskIntoConstraints = false
            root.view.addSubview(item)
        }
        let guide = root.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            report.topAnchor.constraint(equalTo: guide.topAnchor),
            report.leftAnchor.constraint(equalTo: guide.leftAnchor),
            report.rightAnchor.constraint(equalTo: guide.rightAnchor),
            report.heightAnchor.constraint(equalToConstant: 20),
            web.topAnchor.constraint(equalTo: report.bottomAnchor),
            web.leftAnchor.constraint(equalTo: guide.leftAnchor),
            web.rightAnchor.constraint(equalTo: guide.rightAnchor),
            web.bottomAnchor.constraint(equalTo: guide.bottomAnchor)
        ])
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = root
        self.window = w
        w.makeKeyAndVisible()
        let build = ProcessInfo.processInfo.environment["DECK_BUILD"] ?? "fixed"
        web.load(URLRequest(url: URL(string: "http://127.0.0.1:8176/\(build)/")!))
        return true
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        report.text = message.body as? String
    }
}

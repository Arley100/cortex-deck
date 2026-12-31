import XCTest

final class AudioTests: XCTestCase {
    @MainActor func testSound() {
        let app = XCUIApplication()
        let web = app.webViews.firstMatch
        let report = app.staticTexts["audio-report"]
        func tap(_ label: String) -> Bool {
            let el = web.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", label)).firstMatch
            guard el.waitForExistence(timeout: 8) else {
                print("QA Missing \(label): \(web.debugDescription.prefix(1800))")
                XCTFail("Missing button \(label)")
                return false
            }
            el.tap()
            return true
        }
        func read(_ stage: String) -> [String] {
            Thread.sleep(forTimeInterval: 0.55)
            let value = report.label
            print("QA-RESULT \(stage) \(value)")
            return value.components(separatedBy: " ")
        }
        for build in ["original", "merged"] {
            app.launchEnvironment["DECK_BUILD"] = build
            app.launch()
            defer { app.terminate() }
            guard tap("Settings") else { continue }
            let first = read(build + " settings")
            guard tap("EXIT") else { continue }
            _ = read(build + " exit")
            guard tap("Settings") else { continue }
            let repeatTap = read(build + " second-settings")
            guard tap("EXIT") else { continue }
            if build != "fixed" { continue }
            XCTAssertEqual(first.first, "running")
            XCTAssertEqual(first.last, "0")
            XCTAssertEqual(first.dropFirst().first, "1")
            XCTAssertGreaterThan(Int(first.dropFirst(2).first ?? "") ?? 0, 0)
            XCTAssertEqual(repeatTap.dropFirst().first, "3")
            guard tap("Start reset"), tap("START") else { continue }
            let round = read(build + " round")
            guard tap("tap on green") else { continue }
            let hit = read(build + " game-tap")
            XCTAssertEqual(hit.last, "0")
            XCTAssertGreaterThan(Int(hit[1]) ?? 0, Int(round[1]) ?? 0)
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 1)
            app.activate()
            guard tap("EXIT") else { continue }
            _ = read(build + " after-resume")
        }
    }
}

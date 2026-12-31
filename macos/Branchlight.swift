
import AppKit
import WebKit
import PDFKit
import UniformTypeIdentifiers

private let pages = ["trace", "home", "sessions", "cache", "guard", "team"]
private let namesZH = ["时间线","用量对比","会话","缓存试算","代理限制","团队复核"]
private let namesEN = ["Timeline","Compare","Sessions","Cache","Limits","Team"]

@MainActor
final class Controller: NSObject, NSApplicationDelegate, WKUIDelegate,
                        WKNavigationDelegate, WKScriptMessageHandler, NSMenuItemValidation {
    let verify = CommandLine.arguments.contains("--verify")
    var skin="system"
    var window: NSWindow!
    var web: WKWebView!
    var english = false, busy = false, printable = false, inspecting = true
    var slot = 0, loaded = false, choosingJSON = false
    var received = [String: String]()
    var blockedNavigation = 0
    var verifyURLs = [URL]()
    var printDoc:PDFDocument?
    let rootFile = Bundle.main.url(forResource: "Branchlight", withExtension: "html")!

    func t(_ zh: String, _ en: String) -> String { english ? en : zh }
    var names: [String] { english ? namesEN : namesZH }
    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        let bridge = try! String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8)
        let c = config.userContentController
        c.add(self, name: "branchlight")
        c.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1370, height: 820), configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.allowsMagnification = false
        let visible = NSScreen.main?.visibleFrame ?? NSRect(x: 0,y: 0,width: 1440,height: 910)
        let size = NSSize(width: min(1460, visible.width - 50), height: min(920, visible.height - 85))
        window = NSWindow(contentRect: NSRect(origin: .zero, size: size),
                styleMask: [.titled,.resizable,.miniaturizable,.closable], backing: .buffered, defer: false)
        window.title = "Branchlight"
        window.titleVisibility = .visible
        window.isReleasedWhenClosed = false
        window.isRestorable = false
        window.contentMinSize = NSSize(width: 900,height: 530)
        window.backgroundColor = .windowBackgroundColor
        web.underPageBackgroundColor = .windowBackgroundColor
        window.contentView = web
        window.center()
        setupMenu()
        refreshWindowTitle()
        if verify {
            window.setContentSize(NSSize(width: 1410,height: 842))
            // An offscreen window exercises the actual title bar without taking focus or capturing the desktop.
            window.setFrameOrigin(NSPoint(x: -16000,y: -16000))
            window.orderBack(nil)
            DispatchQueue.main.asyncAfter(deadline: .now()+95) {
                fputs("Verification timed out.\n", stderr)
                exit(2)
            }
        } else {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        web.loadFileURL(rootFile, allowingReadAccessTo: rootFile)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { window.makeKeyAndOrderFront(nil) }
        return true
    }
    func refreshWindowTitle() {
        window.title = "Branchlight — "+names[slot]
    }
    func send(_ command:String) {
        guard loaded && (!busy || command=="print" || command=="escape") else {return}
        let commands=["appearance-system","appearance-light","appearance-dark","import","export","lang","help","toggle","method","privacy","quality","search","clear",
                      "print","escape","tr-more","tr-less","tr-fit","tr-pool","tr-addmark","tr-focusbench","tr-monitor","tr-all","tr-gaps","tr-previous","tr-following"]+pages.map{"nav-"+$0}
        guard commands.contains(command) else {return}
        web.evaluateJavaScript("window.branchHandle('\(command)')",completionHandler:nil)
    }
    func setupMenu() {
        let bar=NSMenu()
        func menu(_ name:String)->NSMenu {
            let item=bar.addItem(withTitle:name,action:nil,keyEquivalent:"")
            let m=NSMenu(title:name)
            item.submenu=m
            return m
        }
        func native(_ m:NSMenu,_ title:String,_ sel:Selector,_ key:String="", _ mods:NSEvent.ModifierFlags = .command){
            let item=m.addItem(withTitle:title,action:sel,keyEquivalent:key)
            item.keyEquivalentModifierMask = mods
        }
        func action(_ m:NSMenu,_ title:String,_ name:String,_ key:String="",_ mods:NSEvent.ModifierFlags = .command){
            let item=m.addItem(withTitle:title,action:#selector(menuCommand(_:)),keyEquivalent:key)
            item.keyEquivalentModifierMask = mods;item.target=self;item.representedObject=name
        }
        let appMenu=menu("Branchlight")
        native(appMenu,t("关于 Branchlight","About Branchlight"),#selector(NSApplication.orderFrontStandardAboutPanel(_:)))
        appMenu.addItem(.separator())
        native(appMenu,t("隐藏 Branchlight","Hide Branchlight"),#selector(NSApplication.hide(_:)),"h")
        native(appMenu,t("退出 Branchlight","Quit Branchlight"),#selector(NSApplication.terminate(_:)),"q")
        let file=menu(t("文件","File"))
        action(file,t("导入日志…","Open Logs…"),"import","o")
        action(file,t("导出用量对比…","Export Comparison…"),"export","e")
        action(file,t("打印团队复核…","Print Team Review…"),"print","p")
        file.addItem(.separator())
        action(file,t("清空结果并载入示例…","Reset to Sample…"),"clear")
        native(file,t("关闭","Close"),#selector(NSWindow.performClose(_:)),"w")
        let edit=menu(t("编辑","Edit"))
        native(edit,t("撤销","Undo"),Selector(("undo:")),"z")
        native(edit,t("重做","Redo"),Selector(("redo:")),"z",[.shift,.command])
        edit.addItem(.separator())
        native(edit,t("剪切","Cut"),#selector(NSText.cut(_:)),"x")
        native(edit,t("复制","Copy"),#selector(NSText.copy(_:)),"c")
        native(edit,t("粘贴","Paste"),#selector(NSText.paste(_:)),"v")
        native(edit,t("全选","Select All"),#selector(NSText.selectAll(_:)),"a")
        action(edit,t("查找会话","Find Session"),"search","f")
        let view=menu(t("显示","View"))
        for i in pages.indices {action(view,names[i],"nav-"+pages[i],String(i+1))}
        view.addItem(.separator())
        action(view,t("显示或隐藏会话库","Toggle Session Library"),"tr-pool","b",[.option,.command])
        action(view,t("展开或还原时间线","Toggle Full Timeline"),"tr-focusbench")
        action(view,t("检查器或计算方法","Inspector or Calculation Method"),"toggle","i")
        action(view,t("放大","Zoom In"),"tr-more","=")
        action(view,t("缩小","Zoom Out"),"tr-less","-")
        action(view,t("适应会话宽度","Fit Session"),"tr-fit","0")
        view.addItem(.separator())
        action(view,t("用量监看","Usage Monitor"),"tr-monitor")
        action(view,t("调用记录","Call Log"),"tr-all")
        action(view,t("疑似重写","Possible Rewrites"),"tr-gaps")
        action(view,t("标记或取消标记","Toggle Flag"),"tr-addmark")
        action(view,t("上一次疑似重写","Previous Possible Rewrite"),"tr-previous","[")
        action(view,t("下一次疑似重写","Next Possible Rewrite"),"tr-following","]")
        view.addItem(.separator())
        let options=view.addItem(withTitle:t("外观","Appearance"),action:nil,keyEquivalent:"")
        let styles=NSMenu(title:options.title)
        options.submenu=styles
        action(styles,t("跟随系统","System"),"appearance-system")
        action(styles,t("浅色","Light"),"appearance-light")
        action(styles,t("深色","Dark"),"appearance-dark")
        action(view,t("切换至英文","Switch to Chinese"),"lang")
        let win=menu(t("窗口","Window"))
        native(win,t("最小化","Minimize"),#selector(NSWindow.performMiniaturize(_:)),"m")
        native(win,t("缩放","Zoom"),#selector(NSWindow.performZoom(_:)))
        native(win,t("进入全屏","Enter Full Screen"),#selector(NSWindow.toggleFullScreen(_:)),"f",[.control,.command])
        let help=menu(t("帮助","Help"))
        action(help,t("使用帮助","Quick Start"),"help","/",[.shift,.command])
        action(help,t("导入检查","Import Checks"),"quality")
        action(help,t("计算方法","Calculation Method"),"method")
        action(help,t("隐私说明","Privacy"),"privacy")
        NSApp.mainMenu=bar
        NSApp.windowsMenu=win
        NSApp.helpMenu=help
    }
    @objc func menuCommand(_ item:NSMenuItem){
        if let key=item.representedObject as? String{send(key)}
    }
    func validateMenuItem(_ item:NSMenuItem)->Bool{
        guard let key=item.representedObject as? String else{return true}
        if key.hasPrefix("nav-") {item.state=key=="nav-"+pages[slot] ? .on:.off}
        if key.hasPrefix("appearance-") {item.state=key=="appearance-"+skin ? .on:.off}
        if key=="print"{return loaded && printable}
        if key.hasPrefix("tr-") && slot != 0 {return false}
        return loaded && !busy
    }

    func webView(_ webView:WKWebView, decidePolicyFor action:WKNavigationAction,
                 decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        if let url=action.request.url {
            if url.isFileURL && url.standardizedFileURL==rootFile.standardizedFileURL && action.targetFrame?.isMainFrame == true{
                decisionHandler(.allow);return
            }
            let docs:Set<String>=["https://platform.claude.com/docs/en/about-claude/pricing",
                "https://code.claude.com/docs/en/prompt-caching","https://code.claude.com/docs/en/hooks",
                "https://github.com/anthropics/claude-code/issues/120261",
                "https://github.com/anthropics/claude-code/issues/113510",
                "https://github.com/anthropics/claude-code/issues/117010",
                "https://github.com/anthropics/claude-code/issues/114899",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8077188708",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8062338498",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8140560680",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8194175121",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8255996387",
                "https://github.com/anthropics/claude-code/issues/120261#issuecomment-8177096144"]
            if action.navigationType == .linkActivated && docs.contains(url.absoluteString) && !verify {
                NSWorkspace.shared.open(url)
            }
        }
        blockedNavigation+=1
        decisionHandler(.cancel)
    }
    func webView(_ webView:WKWebView, runOpenPanelWith parameters:WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler:@escaping ([URL]?)->Void){
        guard frame.isMainFrame, webView.url?.standardizedFileURL==rootFile.standardizedFileURL else {
            completionHandler(nil);return
        }
        let panel=NSOpenPanel()
        let folder=parameters.allowsDirectories
        panel.canChooseDirectories=folder
        panel.canChooseFiles = !folder
        panel.canCreateDirectories=false
        panel.allowsMultipleSelection = !folder && parameters.allowsMultipleSelection
        panel.showsHiddenFiles=folder
        panel.resolvesAliases=true
        if folder {
            panel.title=t("选择 Claude Code 项目文件夹","Select a Claude Code project")
            panel.message=t("包含 subagents 子文件夹的项目可显示独立代理轨道。","Select a project with its subagents folder to display agent tracks.")
        }else{
            let json=choosingJSON
            panel.title=json ? t("选择 Branchlight 汇总或模板","Select a Branchlight report or template") : t("选择 Claude Code 日志","Select Claude Code logs")
            panel.allowedContentTypes=json ? [.json] : [UTType(filenameExtension:"jsonl") ?? .data]
        }
        if verify {
            received[folder ? "folder" : choosingJSON ? "json" : "files"]=String(verifyURLs.count)
            let selected=verifyURLs
            verifyURLs=[]
            completionHandler(selected.isEmpty ? nil:selected)
            return
        }
        panel.beginSheetModal(for:window){ result in completionHandler(result == .OK ? panel.urls:nil) }
    }
    func validName(_ name:String)->Bool{
        if name=="branchlight-watch.cjs" {return true}
        let pattern="^branchlight(?:-[a-z-]+\\.(?:md|json)|_(?:observe|guard)_[0-9]{1,5}_[0-9]{1,5}(?:_wf)?\\.py)$"
        return name.utf8.count<90 && name.range(of:pattern,options:.regularExpression) != nil && !name.contains("\n") && !name.contains("\r")
    }
    func save(_ text:String,_ name:String) {
        guard validName(name),text.utf8.count<=2*1024*1024 else {return}
        if verify {received[name]=text;return}
        let panel=NSSavePanel()
        panel.nameFieldStringValue=name
        panel.canCreateDirectories=true
        panel.isExtensionHidden=false
        panel.allowedContentTypes=[UTType(filenameExtension:(name as NSString).pathExtension) ?? .plainText]
        panel.beginSheetModal(for: window){[weak self] response in
            guard let self=self,response == .OK,let url=panel.url else{return}
            do {try text.write(to:url,atomically:true,encoding:.utf8)}
            catch {NSAlert(error:error).beginSheetModal(for:self.window)}
        }
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame, message.webView===web, let url=message.frameInfo.request.url,
              url.isFileURL, url.standardizedFileURL==rootFile.standardizedFileURL,
              let v=message.body as? [String:Any], let op=v["op"] as? String else{return}
        switch op {
        case "state":
            guard let en=v["en"] as? Bool,let idx=v["index"] as? Int,pages.indices.contains(idx) else{return}
            if english != en {english=en;setupMenu()}
            if let requested=v["skin"] as? String,["light","dark","system"].contains(requested),skin != requested {
                skin=requested
                window.appearance = requested=="system" ? nil : NSAppearance(named: requested=="light" ? .aqua : .darkAqua)
            }
            busy=v["busy"] as? Bool ?? false
            inspecting=v["inspect"] as? Bool ?? false
            printable=v["printable"] as? Bool ?? false
            slot=idx;loaded=true;refreshWindowTitle()
        case "picker": choosingJSON=v["json"] as? Bool ?? false
        case "save": if let s=v["text"] as? String,let n=v["name"] as? String{save(s,n)}
        case "copy":
            guard let text=v["text"] as? String, text.utf8.count<=2*1024*1024 else{return}
            if verify{received["clipboard"]=text;return}
            NSPasteboard.general.clearContents()
            let did=NSPasteboard.general.setString(text,forType:.string)
            web.evaluateJavaScript(did ? "notify(t('已复制到剪贴板','Copied to clipboard'))":"notify(t('未能复制','Copy failed'))")
        case "print", "pdf":
            guard printable && busy,let packet=v["packet"] as? [String:Any],
                  let data=ReviewPDF(english:english)?.make(packet),let pdf=PDFDocument(data:data),
                  pdf.pageCount>0 && pdf.pageCount<50 else{return}
            if verify {
                received[op]="requested"
                received["pdf"]="verifying"
                if let dir=ProcessInfo.processInfo.environment["BRANCHLIGHT_VERIFY_DIR"]{
                    let name=english ? "mac-team-en.pdf" : "mac-team-preview.pdf"
                    let dest=URL(fileURLWithPath:dir,isDirectory:true).appendingPathComponent(name)
                    do {try data.write(to:dest,options:.atomic)}catch{return}
                }
                if pdf.pageCount==1 && pdf.string?.contains("42.9%")==true && pdf.string?.contains("88.7%")==true {
                    received["pdf"]="ok"
                }
                return
            }
            if op=="pdf" {
                let panel=NSSavePanel()
                panel.allowedContentTypes=[.pdf]
                panel.nameFieldStringValue="branchlight-team.pdf"
                panel.beginSheetModal(for:window){[weak self] response in
                    guard let self=self,response == .OK,let dest=panel.url else{return}
                    do{try data.write(to:dest,options:.atomic)}
                    catch{NSAlert(error:error).beginSheetModal(for:self.window)}
                }
                return
            }
            printDoc=pdf
            let info=NSPrintInfo.shared.copy() as! NSPrintInfo
            guard let job=pdf.printOperation(for:info,scalingMode:.pageScaleDownToFit,autoRotate:true) else{return}
            job.jobTitle=t("Branchlight 团队复核","Branchlight Team Review")
            job.runModal(for:window,delegate:self,didRun:#selector(finishedPrinting(_:success:contextInfo:)),contextInfo:nil)
        default:break
        }
    }
    @objc func finishedPrinting(_ operation:NSPrintOperation,success:Bool,contextInfo:UnsafeMutableRawPointer?){
        printDoc=nil
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        if verify { Task { @MainActor in await check() } }
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){
        if verify {fputs("Page did not load.\n",stderr);exit(2)}
        NSAlert(error:error).beginSheetModal(for:window)
    }
    private func check() async{
        func js(_ script:String) async throws ->Any?{try await web.evaluateJavaScript(script)}
        func expect(_ label:String,_ value:Bool) {
            if !value{fputs("FAIL \(label)\n",stderr);exit(1)}
            print("PASS \(label)")
        }
        func verifyJS(_ label:String,_ source:String) async throws {
            let yes=try await js("!!(\(source))") as? Bool
            expect(label,yes==true)
        }
        // Commands run out of process. Wait for preceding JS and its bridge messages before checking.
        func waitForState(_ ready: () -> Bool = {true}) async {
            for _ in 0..<75 {
                _ = try? await js("document.readyState")
                try? await Task.sleep(nanoseconds:40_000_000)
                if ready(){ return }
            }
        }
        do{
            await waitForState { self.loaded }
            expect("local ephemeral web view", loaded && !web.configuration.websiteDataStore.isPersistent)
            let shortcuts=NSApp.mainMenu?.items.flatMap{$0.submenu?.items ?? []}.compactMap{$0.representedObject as? String}.filter{$0.hasPrefix("nav-")} ?? []
            expect("six workspace menu bindings",shortcuts==pages.map{"nav-"+$0})
            try await verifyJS("workspace switcher","document.querySelectorAll('#footer .page-tab').length===6 && document.querySelector('#footer .page-tab[aria-current=page]').dataset.action==='nav-trace'")
            try await verifyJS("library, scope and clips","document.querySelectorAll('.take').length>=9 && document.querySelector('#scope-plot svg .scope-a').getAttribute('d').length>35 && document.querySelectorAll('.run-clip').length>13 && !!document.querySelector('.is-current')")
            try await verifyJS("default dark console","document.documentElement.dataset.appearance==='dark' && document.querySelector('#bench .viewer-desk').clientHeight>200")
            try await verifyJS("timeline and linked inspector","document.querySelectorAll('.lane').length==13 && document.getElementById('trace-source').textContent=='agent-a56.jsonl:23' && getComputedStyle(document.querySelector('#header')).visibility=='visible'")
            if let dir=ProcessInfo.processInfo.environment["BRANCHLIGHT_VERIFY_DIR"]{
                let dst=URL(fileURLWithPath:dir,isDirectory:true)
                if let frame=window.contentView?.superview,let rep=frame.bitmapImageRepForCachingDisplay(in:frame.bounds){
                    frame.cacheDisplay(in:frame.bounds,to:rep)
                    try rep.representation(using:.png,properties:[:])?.write(to:dst.appendingPathComponent("chrome.png"))
                }
                let config=WKSnapshotConfiguration()
                config.snapshotWidth=NSNumber(value:1410)
                let snapshot=try await web.takeSnapshot(configuration:config)
                if let tiff=snapshot.tiffRepresentation,let rep=NSBitmapImageRep(data:tiff){
                    try rep.representation(using:.png,properties:[:])?.write(to:dst.appendingPathComponent("workspace.png"))
                }
            }
            send("appearance-dark");await waitForState { self.skin=="dark" }
            expect("native dark appearance",skin=="dark" && window.appearance?.name == .darkAqua)
            try await verifyJS("dark timeline","document.documentElement.classList.contains('night') && getComputedStyle(document.body).backgroundColor=='rgb(30, 31, 33)'")
            _=try await js("document.querySelector('[data-action=tr-timeinfo]').click()")
            await waitForState { self.busy }
            try await verifyJS("request source and duration", "document.querySelector('.timing-lines').textContent.includes('agent-a56.jsonl:22') && document.querySelector('.timing-measures').textContent.includes('05:26.099')")
            send("escape");await waitForState { !self.busy }
            send("tr-addmark");await waitForState()
            try await verifyJS("review flag","document.querySelector('#mark-count').textContent==='1' && !!document.querySelector('.scale-flag')")
            send("tr-addmark");send("tr-gaps");await waitForState()
            try await verifyJS("filtered list","!document.querySelector('#call-list').hidden && document.querySelectorAll('[data-row]').length===19")
            send("tr-monitor");send("tr-focusbench");await waitForState()
            try await verifyJS("timeline expansion","document.querySelector('#bench').dataset.focus==='true' && document.querySelector('#tracks').clientHeight>600")
            send("tr-focusbench");send("tr-more");await waitForState()
            try await verifyJS("zoom navigator","!document.querySelector('#trace-navigator').hidden && document.querySelector('#trace-strip').childElementCount>0")
            send("tr-fit");send("appearance-light");await waitForState { self.skin=="light" }
            expect("native light appearance",skin=="light" && window.appearance?.name == .aqua)
            send("appearance-system");await waitForState { self.skin=="system" }
            expect("follow system appearance",skin=="system" && window.appearance==nil)
            send("toggle");await waitForState()
            expect("inspector toggle", !inspecting);send("toggle");await waitForState()
            _=try await js("document.querySelector('[data-action=copy-trace-source]').click()")
            await waitForState();expect("explicit copy bridge",received["clipboard"]=="agent-a56.jsonl:23")
            _=try await js("document.querySelector('[data-action=tr-note]').click()")
            await waitForState()
            _=try await js("document.querySelector('[data-action=copy-trace-note]').click()")
            await waitForState()
            let note=received["clipboard"] ?? ""
            expect("redacted event note",note.contains("43,546") && !note.contains("agent-a56") && !note.contains("2026-12-19"))
            send("escape");await waitForState { !self.busy }
            send("lang");await waitForState()
            expect("English menu and title",english && window.title.contains("Timeline"))
            try await verifyJS("English workspace bar","document.querySelector('.page-tab').textContent.includes('Timeline')")
            send("lang");await waitForState { !self.english }
            for i in [1,2,3,4,5,0]{
                send("nav-"+pages[i])
                await waitForState { self.slot==i && !self.english }
                expect("workspace \(i+1)",slot==i && !english)
            }
            send("nav-cache");await waitForState { self.slot==3 }
            try await verifyJS("three gap clocks", "document.querySelectorAll('.clock-matrix tbody tr').length===3 && document.querySelector('#cache-kind').options.length===4")
            _=try await js("document.querySelector('[data-action=summary-gaps]').click()")
            await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=save-gaps]').click()")
            await waitForState()
            let gaps=received["branchlight-sample-gaps.md"] ?? ""
            expect("cache gap summary",gaps.contains("85 / 85") && gaps.contains("2,759,366") && !gaps.contains("2026-12-19"))
            send("escape");await waitForState { !self.busy }
            _=try await js("document.querySelector('[data-action=watch-alerts]').click()")
            await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=save-watch]').click()")
            await waitForState()
            let watcher=received["branchlight-watch.cjs"] ?? ""
            expect("bundled watcher",watcher.contains("function newWatch(") && watcher.contains("function newCollector(") && !watcher.contains("../src/engine.js") && !watcher.contains("studio-web"))
            send("escape");await waitForState { !self.busy }
            send("nav-trace");await waitForState { self.slot==0 }
            send("import");await waitForState { self.busy }
            try await verifyJS("import dialog","document.querySelector('dialog[open] [data-action=pick-folder]')")
            send("escape");await waitForState { !self.busy }
            send("export");await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=save-export]').click()")
            await waitForState()
            expect("Markdown bridge",received["branchlight-sample-review.md"]?.contains("5,382,432") == true)
            _=try await js("document.querySelector('[data-action=format-json]').click();document.querySelector('[data-action=save-export]').click()")
            await waitForState()
            expect("JSON bridge",received["branchlight-sample-summary.json"]?.contains("branchlight/2") == true)
            send("escape");await waitForState { !self.busy };send("nav-guard");await waitForState { self.slot==4 }
            _=try await js("document.querySelector('[data-action=guard-download]').click()")
            await waitForState()
            expect("observe launcher bridge",received["branchlight_observe_3_8_wf.py"]?.contains("\"observe\": True") == true)
            send("import");await waitForState { self.busy }
            _=try await js("document.querySelector('#dialog [data-action=clockdemo]').click()")
            await waitForState { self.slot==0 && !self.busy }
            try await verifyJS("slow reply sample", "document.querySelector('.gap-slot').textContent.includes('16 ms') && document.querySelector('.reply-slot').textContent.includes('05:05.022')")
            send("nav-cache");await waitForState { self.slot==3 }
            _=try await js("document.querySelector('[data-action=rangeview-diff]').click()")
            try await verifyJS("mismatched clocks", "document.querySelectorAll('.cache-log tbody tr').length===2 && document.querySelector('.cache-log').textContent.includes('23,750')")
            _=try await js("document.querySelector('[data-action=rangeview-cell_request_window]').click()")
            try await verifyJS("clock drill down", "document.querySelectorAll('.cache-log tbody tr').length===3 && document.querySelector('.full-delta').textContent.includes('+$0.05')")
            _=try await js("document.querySelector('#only-logged').click();document.querySelector('[data-action=rangeview-eligible]').click()")
            try await verifyJS("strict modeling", "document.querySelectorAll('.cache-log tbody tr').length===1 && document.querySelector('.full-delta').textContent.includes('+$0.19')")
            _=try await js("document.querySelector('[data-action=cacheview-ttl]').click();document.querySelector('[data-action=ttldemo]').click()")
            await waitForState { self.slot==3 && !self.busy }
            try await verifyJS("TTL sample", "document.querySelectorAll('.ttl-log tbody tr').length===13 && document.querySelectorAll('.ttl-matrix tbody tr').length===5")
            _=try await js("document.querySelector('[data-action=ttlfilter-pairs]').click()")
            try await verifyJS("launch comparisons", "document.querySelectorAll('.ttl-changes tbody tr').length===3")
            _=try await js("document.querySelector('[data-action=ttlfilter-change]').click();document.querySelector('.ttl-note-cell button').click()")
            await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=save-pair]').click()")
            await waitForState()
            let pair=received["branchlight-sample-pair.md"] ?? ""
            expect("redacted TTL change",pair.contains("30 毫秒") && pair.contains("不同轮输入") && !pair.contains("cache-probe") && !pair.contains("T001"))
            _=try await js("document.querySelector('[data-action=copy-launch-note]').click()")
            await waitForState()
            expect("copy TTL change",!pair.isEmpty && received["clipboard"] == pair)
            send("escape");await waitForState { !self.busy }
            _=try await js("document.querySelector('[data-action=ttlfilter-input_T001]').click()")
            try await verifyJS("input aliases", "document.querySelectorAll('.ttl-log tbody tr').length===3 && !document.querySelector('.ttl-log').textContent.includes('T002')")
            _=try await js("document.querySelector('[data-action=ttlfilter-pair_1h_none]').click()")
            try await verifyJS("request without a write", "document.querySelectorAll('.ttl-log tbody tr').length===1 && document.querySelector('.ttl-log').textContent.includes('T002')")
            _=try await js("document.querySelector('[data-action=ttlfilter-opposite]').click();document.querySelector('.ttl-log tbody td button').click()")
            await waitForState { self.slot==0 }
            try await verifyJS("TTL warning", "document.querySelector('.ttl-warning') && document.querySelector('#trace-source').textContent.includes('agent-ttl-check.jsonl:20')")
            _=try await js("document.querySelector('[data-action=tr-timeinfo]').click()")
            await waitForState { self.busy }
            try await verifyJS("TTL source rows", "document.querySelector('.ttl-lines').textContent.includes('agent-ttl-check.jsonl:19') && document.querySelector('.ttl-lines').textContent.includes('promptCacheRequested')")
            send("escape");await waitForState { !self.busy }
            send("nav-cache");await waitForState { self.slot==3 }
            try await verifyJS("TTL filter restored", "document.querySelectorAll('.ttl-log tbody tr').length===1 && document.querySelector('[data-action=ttlfilter-opposite]').getAttribute('aria-pressed')==='true'")
            send("nav-team");await waitForState { self.slot==5 }
            _=try await js("document.querySelector('[data-action=sample-team]').click()");await waitForState()
            send("print");await waitForState()
            try await verifyJS("preview uses matched coverage","document.querySelector('.paper-preview').textContent.includes('42.9%')")
            send("print");await waitForState()
            expect("print preparation",received["print"]=="requested")
            expect("native one-page PDF contains matching and coverage",received["pdf"]=="ok")
            send("escape");await waitForState { !self.busy }
            send("lang");await waitForState()
            send("print");await waitForState()
            _=try await js("document.getElementById('save-pdf').click()")
            await waitForState()
            expect("English PDF",received["pdf"]=="ok")
            send("escape");await waitForState { !self.busy }
            send("lang");await waitForState()
            _=try await js("""
               var example=new File([JSON.stringify({type:'assistant',timestamp:'2026-12-16T09:00:00Z',sessionId:'synthetic-test',version:'2.1.346',
                 message:{id:'m42',model:'claude-sonnet-5-5',usage:{input_tokens:4,output_tokens:18,cache_read_input_tokens:9000,cache_creation_input_tokens:2801}}})],'one.jsonl');
               parseInput([example]); true
            """)
            for _ in 0...40 {await waitForState();if !busy && slot==0 {break}}
            try await verifyJS("local file parser","document.querySelector('#trace-source').textContent=='one.jsonl:1' && document.querySelector('.hot').textContent.includes('2,801')")

            let sandbox=FileManager.default.temporaryDirectory.appendingPathComponent("branchlight-verification-"+UUID().uuidString, isDirectory:true)
            let project=sandbox.appendingPathComponent("project", isDirectory:true)
            let children=project.appendingPathComponent("sample/subagents",isDirectory:true)
            try FileManager.default.createDirectory(at:children,withIntermediateDirectories:true)
            defer {try? FileManager.default.removeItem(at:sandbox)}
            let entry="""
            {"type":"assistant","sessionId":"sample","version":"2.1.346","cwd":"/example/local","timestamp":"2026-12-12T00:02:03Z","message":{"id":"first","model":"claude-sonnet-5-5","usage":{"input_tokens":5,"output_tokens":40,"cache_read_input_tokens":23005,"cache_creation_input_tokens":7200}}}
            """
            let file=project.appendingPathComponent("sample.jsonl")
            try entry.write(to:file,atomically:true,encoding:.utf8)
            try entry.replacingOccurrences(of:"first",with:"second").write(to:children.appendingPathComponent("agent-example.jsonl"),atomically:true,encoding:.utf8)
            try "ignored".write(to:project.appendingPathComponent("notes.txt"),atomically:true,encoding:.utf8)
            verifyURLs=[file]
            send("import");await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=pick-files]').click()")
            for _ in 0...30 {await waitForState();if !busy && slot==0{break}}
            expect("file selection callback",received["files"]=="1")
            try await verifyJS("file input", "document.querySelector('#trace-source')?.textContent=='sample.jsonl:1'")
            verifyURLs=[project]
            send("import");await waitForState { self.busy }
            _=try await js("document.querySelector('[data-action=pick-folder]').click()")
            for _ in 0...30 {await waitForState();if !busy && slot==0{break}}
            expect("directory selection callback",received["folder"]=="1")
            try await verifyJS("nested agent import","document.querySelectorAll('.lane').length==2 && document.querySelectorAll('.logtable tbody tr').length==2")
            let teamFile=sandbox.appendingPathComponent("member.json")
            try received["branchlight-sample-summary.json"]!.write(to:teamFile,atomically:true,encoding:.utf8)
            verifyURLs=[teamFile]
            send("nav-team");await waitForState { self.slot==5 }
            _=try await js("document.querySelector('[data-action=clear-team]')?.click();document.querySelector('[data-action=team-import]').click()")
            for _ in 0...20 {await waitForState();if printable{break}}
            expect("team JSON file selection",received["json"]=="1" && printable)
            try FileManager.default.removeItem(at:sandbox)
            expect("constrained filenames",validName("branchlight-team.md") && !validName("../a.py") && !validName("branchlight-fixture.app"))
            expect("no unexpected navigation",blockedNavigation==0)
            print("Branchlight verification passed. Tested only synthetic data. No system clipboard changes.")
            exit(0)
        }catch{fputs("FAIL \(error)\n",stderr);exit(1)}
    }
}

@main
struct Main {
    @MainActor static func main() {
        let app=NSApplication.shared
        let controller=Controller()
        app.setActivationPolicy(controller.verify ? .accessory:.regular)
        app.delegate=controller
        withExtendedLifetime(controller){app.run()}
    }
}

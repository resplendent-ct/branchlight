
import AppKit
// Original app icon. Render vector artwork to each macOS iconset size.
let dir = URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
func draw(_ pixels:Int,_ path:URL) {
    let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:pixels,pixelsHigh:pixels,
        bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,
        colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    let space=NSGraphicsContext(bitmapImageRep:bitmap)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current=space
    let g=space.cgContext
    g.scaleBy(x:CGFloat(pixels)/1024,y:CGFloat(pixels)/1024)
    func color(_ r:Int,_ g:Int,_ b:Int,_ a:CGFloat=1)->NSColor {
        NSColor(srgbRed: CGFloat(r)/255,green:CGFloat(g)/255,blue:CGFloat(b)/255,alpha:a)
    }
    let inset:CGFloat = pixels<48 ? 67:100
    let shape=NSBezierPath(roundedRect:NSRect(x:inset,y:inset,width:1024-inset*2,height:1024-inset*2),xRadius:192,yRadius:192)
    NSGraphicsContext.saveGraphicsState()
    let shadow=NSShadow()
    shadow.shadowBlurRadius=CGFloat(pixels)*0.023
    shadow.shadowColor=color(18,24,44,0.30)
    shadow.shadowOffset=NSSize(width:0,height:-CGFloat(pixels)*0.017)
    shadow.set()
    color(22,30,44).setFill()
    shape.fill()
    NSGraphicsContext.restoreGraphicsState()
    NSGradient(starting:color(59,68,84),ending:color(17,24,36))!.draw(in:shape,angle:-90)
    color(211,229,255,0.25).setStroke();shape.lineWidth=6;shape.stroke()
    func line(_ x:CGFloat,_ end:CGFloat,_ y:CGFloat,_ tone:NSColor) {
        let p=NSBezierPath()
        p.move(to:NSPoint(x:x,y:y));p.line(to:NSPoint(x:end,y:y))
        p.lineWidth=pixels<48 ? 87:75;p.lineCapStyle = .round
        tone.setStroke();p.stroke()
    }
    for (y,ranges,shade) in [(690,[(241,445),(597,740)],color(78,189,255)),(512,[(360,519),(659,786)],color(65,216,199)),(334,[(224,287),(442,676)],color(255,171,76))]{
        for range in ranges {line(CGFloat(range.0),CGFloat(range.1),CGFloat(y),shade)}
    }
    let marker=NSBezierPath()
    marker.move(to:NSPoint(x:560,y:828));marker.line(to:NSPoint(x:712,y:828))
    marker.line(to:NSPoint(x:712,y:789));marker.line(to:NSPoint(x:655,y:728))
    marker.line(to:NSPoint(x:655,y:211));marker.line(to:NSPoint(x:617,y:211))
    marker.line(to:NSPoint(x:617,y:728));marker.line(to:NSPoint(x:560,y:789));marker.close()
    NSColor.white.setFill();marker.fill()
    NSGraphicsContext.restoreGraphicsState()
    try! bitmap.representation(using:.png,properties:[:])!.write(to:path)
}
for s in [16,32,128,256,512]{
    for scale in 1...2 {
        draw(s*scale,dir.appendingPathComponent("icon_\(s)x\(s)"+(scale==2 ? "@2x":"")+".png"))
    }
}

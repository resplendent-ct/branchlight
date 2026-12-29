
import AppKit
import PDFKit

// Plain text only, with a fixed set of numeric columns. The AppKit renderer paginates the
// review independently of any WebKit modal, scroll offset or screen size.
@MainActor
final class ReviewPDF {
    private let width:CGFloat=595.28, height:CGFloat=841.89, margin:CGFloat=43
    private let ink=NSColor(srgbRed:0.10,green:0.12,blue:0.16,alpha:1)
    private let secondary=NSColor(srgbRed:0.28,green:0.32,blue:0.37,alpha:1)
    private let lineColor=NSColor(srgbRed:0.80,green:0.82,blue:0.85,alpha:1)
    private let blue=NSColor(srgbRed:0.03,green:0.30,blue:0.59,alpha:1)
    private let paper=NSMutableData()
    private let ctx:CGContext
    private let english:Bool
    private var page=0
    private var y:CGFloat=0
    private var available: CGFloat {width-2*margin}
    private var end: CGFloat {height-64}
    init?(english:Bool) {
        var bounds=CGRect(x:0,y:0,width:width,height:height)
        guard let consumer=CGDataConsumer(data:paper as CFMutableData),
              let g=CGContext(consumer:consumer,mediaBox:&bounds,nil) else{return nil}
        ctx=g;self.english=english
    }
    private func text(_ s:String, _ size:CGFloat, _ wt:NSFont.Weight, _ color:NSColor,
                      _ align:NSTextAlignment = .left, _ spacing:CGFloat=2.8)->NSAttributedString{
        let style=NSMutableParagraphStyle()
        style.lineSpacing=spacing
        style.alignment=align
        style.lineBreakMode = .byWordWrapping
        return NSAttributedString(string:s,attributes:[.paragraphStyle:style,.foregroundColor:color,
            .font:NSFont.monospacedDigitSystemFont(ofSize:size,weight:wt)])
    }
    private func draw(_ string:NSAttributedString,_ rect:NSRect){
        string.draw(with:rect,options:[.usesLineFragmentOrigin,.usesFontLeading])
    }
    private func rule(_ y:CGFloat,_ shade:NSColor?=nil){
        ctx.setFillColor((shade ?? lineColor).cgColor)
        ctx.fill(CGRect(x:margin,y:y,width:available,height:0.6))
    }
    private func finishPage(){
        rule(height-51)
        draw(text("Branchlight   /   Claude Code",8.8,.medium,secondary),
             NSRect(x:margin,y:height-43,width:available,height:18))
        draw(text(String(format:"%02d",page),9,.medium,blue,.right),
             NSRect(x:margin,y:height-43,width:available,height:18))
        NSGraphicsContext.restoreGraphicsState()
        ctx.restoreGState()
        ctx.endPDFPage()
    }
    private func newPage(){
        if page>0{finishPage()}
        ctx.beginPDFPage(nil)
        page+=1
        ctx.saveGState()
        ctx.translateBy(x:0,y:height);ctx.scaleBy(x:1,y:-1)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(cgContext:ctx,flipped:true)
        draw(text("Branchlight",12,.bold,ink),NSRect(x:margin,y:32,width:available,height:19))
        draw(text(english ? "Team usage review":"团队用量复核",9.5,.semibold,blue,.right),
             NSRect(x:margin,y:34,width:available,height:19))
        rule(55,ink)
        y=69
    }
    private func paragraph(_ s:String, size:CGFloat=10.5, weight:NSFont.Weight = .regular, color:NSColor?=nil,
                           space:CGFloat=8, left:CGFloat=0){
        guard !s.isEmpty else{return}
        let a=text(s,size,weight,color ?? ink)
        let wid=available-left
        let h=ceil(a.boundingRect(with:NSSize(width:wid,height:4000),options:[.usesLineFragmentOrigin,.usesFontLeading]).height)+2
        if y+h>end{newPage()}
        draw(a,NSRect(x:margin+left,y:y,width:wid,height:h))
        y+=h+space
    }
    private func section(_ zh:String,_ en:String){
        if y+83>end{newPage()}
        y+=6;rule(y);y+=10
        paragraph(english ? en:zh,size:12.2,weight:.semibold,space:6)
    }
    private func tableRow(_ values:[String],title:Bool,even:Bool){
        let widths:[CGFloat]=english ? [29,80,80,66,66,70,available-391]:[34,81,81,66,65,65,available-392]
        var rows=[NSAttributedString]()
        var h:CGFloat=20
        for i in values.indices {
            let s=text(values[i],title ? 8.6:9.1,title ? .semibold:.regular,title ? secondary:ink,
                       i==0 ? .left:.right,1.4)
            rows.append(s)
            let line=s.boundingRect(with:NSSize(width:widths[i]-10,height:500),options:[.usesLineFragmentOrigin,.usesFontLeading]).height
            h=max(h,ceil(line)+8)
        }
        if title || even {
            ctx.setFillColor((title ? NSColor(white:0.936,alpha:1):NSColor(white:0.972,alpha:1)).cgColor)
            ctx.fill(NSRect(x:margin,y:y,width:available,height:h))
        }
        var x=margin
        for i in rows.indices {
            draw(rows[i],NSRect(x:x+5,y:y+3.5,width:widths[i]-10,height:h-4))
            x+=widths[i]
        }
        y+=h
        if title{rule(y)}
    }
    func make(_ data:[String:Any])->Data?{
        guard let title=data["title"] as? String, let scope=data["scope"] as? String,
              let label=data["label"] as? String, let mean=data["mean"] as? String,
              let columns=data["cols"] as? [String],columns.count==7,
              let items=data["rows"] as? [[String:String]],!items.isEmpty,items.count<=200,
              let facts=data["evidence"] as? [String], let coverage=data["coverage"] as? String,
              let flags=data["flags"] as? [String], let omitted=data["omitted"] as? String,
              let warning=data["warning"] as? String, let action=data["action"] as? String else{return nil}
        newPage()
        paragraph(title,size:18,weight:.bold,space:4)
        paragraph(scope,size:9.5,color:secondary,space:13)
        paragraph(label+(english ? " ":"")+mean,space:13)
        let keys=["id","first","second","raw","adjusted","coverage","flag"]
        tableRow(columns,title:true,even:false)
        for (i,row) in items.enumerated(){
            if y+62>end{newPage();tableRow(columns,title:true,even:false)}
            tableRow(keys.map{row[$0] ?? "—"},title:false,even:i%2==1)
        }
        y+=10
        section("需要核对的变化","Observed patterns")
        for (i,fact) in facts.enumerated(){paragraph(String(i+1)+".  "+fact,space:5,left:2)}
        section("覆盖与限制","Coverage and limits")
        paragraph(([coverage]+flags).joined(separator:english ? " ":""),space:5)
        if !omitted.isEmpty {
            let entries=omitted.components(separatedBy:", ")
            for first in stride(from:0,to:entries.count,by:12){
                let part=entries[first..<min(first+12,entries.count)].joined(separator:", ")
                paragraph((english ? "Excluded    ":"未纳入　")+part,size:9.5,color:secondary,space:3)
            }
        }
        paragraph(warning,size:10,color:secondary,space:7)
        section("下一次复测","Next experiment")
        paragraph(action,size:10.8)
        finishPage();ctx.closePDF()
        return paper as Data
    }
}

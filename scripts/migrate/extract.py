import re,html,json,sys,glob,os
src=sys.argv[1]; out=sys.argv[2]
def J(attr,s):
    m=re.search(attr+r'="([^"]*)"',s)
    if not m: return None
    try: return json.loads(html.unescape(m.group(1)))
    except Exception as e: return {'_err':str(e)}
def areas(style, bid):
    # mobile: first rule; desktop: inside @media (min-width: 768px)
    res={}
    m=re.search(r'\.fe-block-'+re.escape(bid)+r' \{ grid-area: ([\d/ -]+); z-index: (-?\d+);',style)
    if m: res['m']=m.group(1); res['mz']=int(m.group(2))
    m=re.search(r'@media \(min-width: 768px\) \{ \.fe-block-'+re.escape(bid)+r' \{ grid-area: ([\d/ -]+); z-index: (-?\d+);',style)
    if m: res['d']=m.group(1); res['dz']=int(m.group(2))
    for k,pat in (('mj',r'\.fe-block-%s \.sqs-block \{ justify-content: ([\w-]+)'),('dj',r'min-width: 768px\) \{ \.fe-block-%s \{[^}]*\} \.fe-block-%s \.sqs-block \{ justify-content: ([\w-]+)')):
        pass
    js=re.findall(r'\.fe-block-'+re.escape(bid)+r' \.sqs-block \{ justify-content: ([\w-]+)',style)
    if js: res['mj']=js[0]; res['dj']=js[-1]
    return res
for f in sorted(glob.glob(os.path.join(src,'*.html'))):
    b=os.path.basename(f)
    if b.startswith(('c_','ev_')): continue
    s=open(f,encoding='utf-8',errors='ignore').read()
    title=re.search(r'<title>(.*?)</title>',s,re.S).group(1).strip()
    desc=re.search(r'<meta name="description" content="([^"]*)"',s)
    ogimg=re.search(r'<meta property="og:image" content="([^"]*)"',s)
    i=s.find('<main'); j=s.find('</main>'); m=s[i:j]
    parts=re.split(r'(?=<section\s+data-test="page-section")',m)[1:]
    secs=[]
    for p in parts:
        p1=re.sub(r'\s+',' ',p)
        sec={'id':re.search(r'data-section-id="([^"]+)"',p1).group(1)}
        st=J('data-current-styles',p1) or {}
        ctx=J('data-current-context',p1) or {}
        sec['theme']=st.get('sectionTheme'); sec['height']=st.get('sectionHeight','').replace('section-height--',''); sec['customHeight']=st.get('customSectionHeight')
        sec['vAlign']=st.get('verticalAlignment','').replace('vertical-alignment--',''); sec['bgMode']=st.get('backgroundMode'); sec['overlay']=st.get('imageOverlayOpacity')
        sec['bgWidth']=st.get('backgroundWidth')
        sec['typeName']=ctx.get('typeName')
        v=ctx.get('video') or {}
        if st.get('backgroundMode')=='video' and v and (v.get('nativeVideoContentItem') or v.get('url')):
            n=v.get('nativeVideoContentItem') or {}
            sec['bgVideo']={'id':n.get('systemDataId'),'filename':n.get('filename'),'filter':v.get('filter'),'filterStrength':v.get('filterStrength'),'speed':v.get('playbackSpeed'),'provider':v.get('videoSourceProvider'),'url':v.get('url'),'ar':(n.get('structuredContent') or {}).get('aspectRatio')}
        bi=ctx.get('backgroundImageId')
        img=re.search(r'class="section-background">\s*<img[^>]*?(?:data-src|src)="([^"]+)"[^>]*',p1)
        if st.get('backgroundImage') and st.get('backgroundMode')=='image':
            bi=st['backgroundImage']; fp=bi.get('mediaFocalPoint') or {}
            sec['bgImage']={'src':bi.get('assetUrl'),'focal':f"{fp.get('x',0.5)},{fp.get('y',0.5)}",'size':bi.get('originalSize'),'effect':st.get('imageEffect')}
        elif img: sec['bgImage']={'src':img.group(1).split('?')[0], 'focal':(re.search(r'data-image-focal-point="([^"]+)"',img.group(0)) or [None,None])[1]}
        pad=re.search(r"class='content-wrapper' style='([^']*)'",p1); sec['padding']=pad.group(1).strip() if pad else ''
        mh=re.search(r'data-fluid-engine-section style="([^"]*)"',p1); sec['style']=mh.group(1) if mh else ''
        style=''.join(re.findall(r'<div data-fluid-engine="true"><style>(.*?)</style>',p1))
        rows=re.findall(r'grid-template-rows: repeat\((\d+),',style)
        gap=re.search(r'row-gap: ([\d.]+)px; column-gap: ([\d.]+)px',style)
        sec['gap']=[float(gap.group(1)),float(gap.group(2))] if gap else [11.0,11.0]
        sec['rows']={'m':int(rows[0]) if rows else 1,'d':int(rows[1]) if len(rows)>1 else None}
        blocks=[]
        for bm in re.finditer(r'<div class="fe-block fe-block-([\w]+)">',p1):
            bid=bm.group(1); start=bm.end()
            nxt=re.search(r'<div class="fe-block fe-block-',p1[start:]); seg=p1[start: start+nxt.start()] if nxt else p1[start:]
            blk={'id':bid, **areas(style,bid)}
            t=re.search(r'data-sqsp-block="(\w+)"',seg); blk['type']=t.group(1) if t else re.search(r'data-definition-name="([^"]+)"',seg).group(1) if re.search(r'data-definition-name="([^"]+)"',seg) else 'unknown'
            if blk['type']=='text':
                # Read text from the uncollapsed source so line breaks inside <pre> survive.
                rawseg=p[p.find('id="block-'+bid+'"'):]
                h=re.search(r'<div class="sqs-html-content"[^>]*>(.*?)</div>\s*<style',rawseg,re.S)
                txt=h.group(1).strip() if h else ''
                parts_=re.split(r'(<pre>.*?</pre>)',txt,flags=re.S)
                blk['html']=''.join(x if x.startswith('<pre>') else re.sub(r'\s+',' ',x) for x in parts_)
                pad=re.findall(r'--tweak-text-block-padding: ([^;]+);',seg); bgc=re.search(r'--tweak-text-block-background-color: ([^;]+);',seg)
                if bgc: blk['bg']=bgc.group(1)
            elif blk['type']=='video':
                cs=J('data-config-settings',seg); cv=J('data-config-video',seg)
                if cv: blk['native']={'id':cv.get('systemDataId'),'ar':cv.get('aspectRatio'),'dur':cv.get('durationSeconds'),'audio':cv.get('audioCodec')}; blk['settings']=cs
                bj=J('data-block-json',p[p.find(bid):] if False else seg)
                emb=re.search(r'(?:src|data-html)="([^"]*vimeo[^"]*)"',seg)
                vm=re.search(r'player\.vimeo\.com/video/(\d+)(?:\?h=|%3Fh%3D|&amp;h=)?([0-9a-f]{6,})?',html.unescape(html.unescape(seg)))
                if vm: blk['vimeo']={'id':vm.group(1),'h':vm.group(2)}
                th=re.search(r'data-src="(https://images\.squarespace-cdn[^"]+)"',seg) or re.search(r'thumbnailUrl&quot;:&quot;([^&]+)',seg)
                if th: blk['thumb']=th.group(1).split('?')[0]
                ar=re.search(r'aspect-ratio:([\d./]+)',seg); blk['arCss']=ar.group(1) if ar else None
                if not vm and not cv: blk['raw']=html.unescape(seg)[:1500]
            elif blk['type']=='image':
                im=re.search(r'<img[^>]*>',seg); tag=im.group(0) if im else ''
                g=lambda a:(re.search(a+r'="([^"]*)"',tag) or [None,None])[1]
                blk['img']={'src':(g('data-src') or g('src') or '').split('?')[0],'alt':html.unescape(g('alt') or ''),'dims':g('data-image-dimensions'),'focal':g('data-image-focal-point')}
                blk['fit']='cover' if 'data-is-image-stretched="true"' in seg else 'contain'
                pos=re.search(r'image-position-(\w+)',seg); blk['position']=pos.group(1) if pos else 'center'
                lk=re.search(r'<a[^>]*href="([^"]+)"',seg); 
                if lk: blk['href']=lk.group(1)
            elif blk['type']=='button':
                a=re.search(r'<a[^>]*href="([^"]*)"[^>]*>(.*?)</a>',seg); blk['href']=a.group(1) if a else None; blk['text']=re.sub('<[^>]+>','',a.group(2)).strip() if a else ''
                blk['cls']=' '.join(re.findall(r'(sqs-button-element--\w+|primary-button-style[^ "]*|secondary[^ "]*)',seg))
            else:
                blk['raw']=html.unescape(seg)[:3000]
            blocks.append(blk)
        sec['blocks']=blocks
        if 'data-sqsp-section="gallery"' in p1:
            props=re.search(r"data-props='([^']*)'",p1)
            sec['gallery']={'props':json.loads(props.group(1)) if props else None,'kind':(re.search(r'gallery-(grid|masonry|strips|slideshow|reel)',p1) or [None,None])[1],
              'images':[{'src':re.search(r'data-src="([^"]+)"',fg).group(1),'dims':(re.search(r'data-image-dimensions="([^"]+)"',fg) or [0,None])[1],'focal':(re.search(r'data-image-focal-point="([^"]+)"',fg) or [0,None])[1],'alt':html.unescape((re.search(r'alt="([^"]*)"',fg) or [0,''])[1]),
                'href':(re.search(r'<a[^>]*href="([^"]+)"',fg) or [0,None])[1],'caption':re.sub('<[^>]+>','',(re.search(r'<figcaption.*?</figcaption>',fg) or [''])[0]).strip()} for fg in re.findall(r'<figure.*?</figure>',p1)]}
        if not blocks: sec['raw']=p1[:2500] if 'portfolio' in p1 or 'user-items' in p1 else None
        secs.append(sec)
    json.dump({'file':b,'title':html.unescape(title),'description':html.unescape(desc.group(1)) if desc else None,'ogImage':ogimg.group(1) if ogimg else None,'sections':secs},open(os.path.join(out,b.replace('.html','.json')),'w'),indent=1)
    print(b,len(secs),sum(len(x['blocks']) for x in secs))

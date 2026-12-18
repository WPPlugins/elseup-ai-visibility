/* SPDX-License-Identifier: GPL-2.0-or-later */
(() => {
    'use strict';
    const root = document.getElementById('elseup-scan');
    if (!root) return;
    const el = key => root.querySelector('#elseup-' + key);
    const tr = root.dataset.language.startsWith('tr');
    const t = (a,b) => tr ? a : b;
    const rules = [
    [
        "Geçerli HTTPS sertifikası ve HTTP yönlendirmesini doğrulayın.",
        "Use a valid HTTPS certificate and redirect HTTP to HTTPS."
    ],
    [
        "HTTP yanıtını inceleyip onarın; hata sayfalarını indekslemeyin.",
        "Inspect and repair the affected response; do not index error pages."
    ],
    [
        "Dışlamanın bilinçli olduğunu kontrol edin; yalnız onaylı açık sayfalarda noindex kaldırın.",
        "Confirm whether exclusion is intentional; only remove noindex from approved public pages."
    ],
    [
        "Sayfayı doğru anlatan özgün başlık ekleyin.",
        "Add a unique title accurately describing the public page."
    ],
    [
        "Tek, doğru açıklama kullanın; mevcut SEO eklentisini önce inceleyin.",
        "Provide one accurate page summary; inspect existing SEO plugin before changing."
    ],
    [
        "Tercih edilen URL’yi belirleyin; yönlendirmeleri ve kopyaları kontrol edin.",
        "Choose one correct preferred URL; verify redirects and duplication first."
    ],
    [
        "Uygun olduğunda tek, açık ana başlık kullanın.",
        "Use a single clear main heading where appropriate."
    ],
    [
        "HTML lang değerini sayfanın diliyle eşleştirin.",
        "Declare the actual document language using the html lang attribute."
    ],
    [
        "Anlamlı görsellere açıklayıcı alt metin ekleyin; dekoratif görseller boş olabilir.",
        "Add descriptive alt text to meaningful images; decorative images may have empty alt."
    ],
    [
        "Hatalı JSON-LD yapısını düzeltip doğrulayın.",
        "Repair malformed JSON-LD and validate it before release."
    ],
    [
        "Görünür, onaylı iş verilerine uygun yapılandırılmış veriyi değerlendirin; değer uydurmayın.",
        "Evaluate appropriate structured data based on visible, verified business facts; do not invent values."
    ]
];
    const labels = ['HTTPS','HTTP',t('İndeksleme talimatı','Indexing directive'),t('Başlık','Title'),t('Meta açıklaması','Meta description'),'Canonical','H1',t('Sayfa dili','Page language'),t('Görsel alt metinleri','Image alt attributes'),'JSON-LD',t('Yapısal veri (öneri)','Structured data (advisory)')];
    function audit(doc,url,code,robots) {
        const all = selector => Array.from(doc.querySelectorAll(selector));
        const meta = all('meta[name]');
        const desc = meta.filter(n=>n.name.toLowerCase()==='description');
        const bot = meta.filter(n=>['robots','googlebot','bingbot'].includes(n.name.toLowerCase())).map(n=>n.content).concat(robots).join(' ');
        const can = all('link[rel~="canonical" i]');
        const href = can.length===1 && can[0].getAttribute('href');
        let canonical=false;
        try { canonical=!!href && new URL(href,url).host===url.host; } catch { canonical=false; }
        let bad=0,found=false;
        const blocks=all('script[type="application/ld+json" i]');
        for (const block of blocks) {
            try {
                const stack=[JSON.parse(block.textContent)];
                while(stack.length) {
                    const item=stack.pop();
                    if(item && typeof item==='object') {
                        if(item['@type']) found=true;
                        for(const key of Object.keys(item)) stack.push(item[key]);
                    }
                }
            } catch { bad++; }
        }
        const missing=all('img:not([alt])').length;
        const title=doc.title.trim(),lang=doc.documentElement.lang.trim();
        const headings=all('h1').length;
        return [
            [url.protocol==='https:',url.protocol],[code>=200 && code<300,code],
            [! /\b(noindex|none)\b/i.test(bot),bot.trim() || t('noindex görülmedi','No noindex found')],
            [!!title,title],[desc.length===1 && !!desc[0].content.trim(),desc.length===1?desc[0].content:desc.length],
            [canonical,href||can.length],[headings===1,headings],[!!lang,lang],
            [missing===0,missing+' / '+all('img').length+t(' eksik',' missing')],
            [bad===0 && blocks.length>0,blocks.length?bad+t(' hatalı',' invalid'):t('Blok yok','No blocks')],
            [found,found?'@type':t('Tür bulunmadı','No type detected')]
        ].map(([ok,value],i)=>({ok:i===9 && !blocks.length?null:ok,value,label:labels[i],advice:rules[i][tr?0:1]}));
    }
    function node(parent,tag,text) {
        const n=document.createElement(tag);
        if(text!==undefined) n.textContent=String(text).slice(0,640);
        parent.appendChild(n);
        return n;
    }
    async function scan(url) {
        const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),15000);
        try {
            if(url.origin!==location.origin || !['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error();
            const res=await fetch(url.href,{mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:abort.signal});
            if(!res.ok || !/^text\/html\b/i.test(res.headers.get('content-type')||'')) throw Error('HTTP '+res.status);
            const reader=res.body.getReader(),decoder=new TextDecoder();
            let html='',size=0;
            for(;;) {
                const {value,done}=await reader.read();
                if(done) break;
                size+=value.byteLength;
                if(size>2097152){abort.abort();throw Error('> 2 MiB');}
                html+=decoder.decode(value,{stream:true});
            }
            html+=decoder.decode();
            if(!html.trim()) throw Error();
            const doc=new DOMParser().parseFromString(html,'text/html');
            if(doc.querySelector('form.post-password-form,form#loginform') || /^(just a moment|checking your browser)/i.test(doc.title)) throw Error();
            return audit(doc,url,res.status,res.headers.get('x-robots-tag')||'');
        } finally { clearTimeout(timer); }
    }
    el('intro').textContent=t('Ziyaretçiye sunulan HTML’yi hesabınızdan çıkmadan, oturum çerezlerini göndermeden kontrol edin. İçerik değişmez. Gerçek AI görünürlüğü ölçülmez.','Review public HTML without sending login cookies. Nothing is changed. AI visibility is not measured.');
    el('label').textContent=t('En fazla 5 sayfa seçin','Select up to 5 pages');
    el('run').textContent=t('Taramayı başlat','Scan selected pages');
    el('panel').hidden=false;
    el('run').addEventListener('click',async()=>{
        const selected=Array.from(el('targets').selectedOptions,x=>x.value);
        const state=el('state'),output=el('results');
        output.replaceChildren();
        if(!selected.length || selected.length>5){state.textContent=t('1–5 sayfa seçin.','Choose 1–5 pages.');return;}
        el('run').disabled=el('targets').disabled=true;
        let count=0;
        try {
            for(const [idx,link] of selected.entries()){
                state.textContent=t('Taranıyor','Scanning')+' '+(idx+1)+' / '+selected.length;
                const card=node(output,'article');
                node(card,'h2',link);
                try {
                    const checks=await scan(new URL(link));
                    for(const check of checks.sort((a,b)=>Number(a.ok)-Number(b.ok))){
                        const item=node(card,'details');
                        const summary=node(item,'summary',(check.ok===null?t('Uygulanamaz','N/A'):check.ok?t('Geçti','Pass'):t('İncele','Review'))+' · '+check.label);
                        summary.className=check.ok?'ev-pass':check.ok===null?'':'ev-review';
                        node(item,'p',String(check.value)||'—');
                        if(check.ok===false){node(item,'p',check.advice);item.open=true;}
                    }
                    count++;
                } catch(e) {
                    node(card,'p',t('Ölçülemedi. Erişimi, yönlendirmeyi ve HTML boyutunu kontrol edin.','Not measured. Check access, redirects and HTML size.')+(/^(HTTP \d+|> 2 MiB)$/.test(e.message)?' '+e.message:''));
                }
            }
            state.textContent=t('İncelenen sayfa: ','Pages reviewed: ')+count+' / '+selected.length;
        } finally { el('run').disabled=el('targets').disabled=false; }
    });
})();

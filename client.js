window.__ModuleLoader__.load({
  id: '@local/dsh-project-memory',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    // DSH_LINKS_BEGIN
const linkId='project-memory'
const linkNames={'data-space':'资料空间','translate-excel':'翻译与词汇','code-atlas':'代码全貌解读','side-chat':'侧边聊天','video-to-text':'视频转文字','school-mail':'同济邮箱','github-workbench':'GitHub 工作台','project-memory':'记忆与隐私'}
const linkActions={'data-space':'选择空间保存资料','translate-excel':'翻译正文、字幕与复习生词','code-atlas':'本地阅读代码与调用关系','side-chat':'在当前对话打开讨论草稿','video-to-text':'转写、字幕与课程笔记','school-mail':'收件箱、待办与日程','github-workbench':'仓库、分支与文件','project-memory':'检查共享范围与恢复状态'}
let linkHub
function makeLinkHub(){
  const plugins=new Map(),listeners=new Set()
  let packet,timer,dialog
  function broadcast(){for(const fn of listeners)fn()}
  function clear(){clearTimeout(timer);packet=null;broadcast()}
  function navigate(id){
    const go=plugins.get(id)
    if(!go)throw Error('请先安装并启用'+linkNames[id])
    go()
  }
  function send(source,target,item){
    if(packet?.busy)throw Error('正在接收上一份资料，请稍后再试')
    if(!plugins.has(target))throw Error('请先安装并启用'+linkNames[target])
    if(!item||!item.name||(!item.file&&!item.text?.trim()&&!item.files?.length))throw Error('没有可转交的内容')
    const bytes=item.file?.size??new Blob([item.text||JSON.stringify(item.files)]).size
    if(bytes>12*1024*1024)throw Error('一次最多转交 12 MB，请缩小范围')
    if(!window.confirm([linkNames[source]+' → '+linkNames[target],item.name+' · '+Math.ceil(bytes/1024)+' KB',item.text?.slice(0,180)||'',packet?'将替换尚未接收的内容。':'','仅在当前窗口暂存 2 分钟，目标页确认后才会使用。继续？'].filter(Boolean).join('\n')))return false
    clear()
    packet={source,target,item,until:Date.now()+120000}
    timer=setTimeout(clear,120000)
    broadcast()
    try{navigate(target)}catch(e){clear();throw e}
    return true
  }
  function palette(){
    if(dialog?.open){dialog.close();return}
    const node=(tag,text,css)=>{const el=document.createElement(tag);if(text)el.textContent=text;el.style.cssText=css||'';return el}
    dialog=node('dialog','','margin:auto;width:min(500px,92vw);box-sizing:border-box;overflow:auto;max-height:80vh;border:1px solid var(--dsw-alias-border-l1,#8885);border-radius:17px;padding:18px;background:var(--dsw-alias-bg-base,Canvas);color:var(--dsw-alias-label-primary,CanvasText);box-shadow:0 18px 64px #0003;font:14px/1.5 system-ui')
    dialog.setAttribute('aria-label','插件工作台')
    const box=dialog
    const pending=node('div')
    function renderPending(){
      pending.replaceChildren()
      const p=packet
      if(!p)return
      const line=node('div','待接收 · '+linkNames[p.target]+' · '+p.item.name.slice(0,72),'margin:8px 0;font-size:13px;overflow-wrap:anywhere')
      const resume=node('button','打开目标页','background:transparent;border:0;cursor:pointer;color:inherit')
      resume.onclick=()=>{box.close();if(packet===p)navigate(p.target)}
      const discard=node('button','丢弃','background:transparent;border:0;cursor:pointer;color:inherit')
      discard.onclick=()=>{if(packet===p&&!p.busy)clear()}
      line.append(resume,discard);pending.append(line)
    }
    listeners.add(renderPending)
    renderPending()
    box.onclose=()=>{listeners.delete(renderPending);box.remove()}
    const header=node('div','','display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px')
    const close=node('button','×','cursor:pointer;color:inherit;background:transparent;border:0;font-size:20px;line-height:1;border-radius:7px;width:28px;height:28px')
    close.setAttribute('aria-label','关闭')
    close.onclick=()=>box.close()
    header.append(node('strong','插件工作台','font-size:17px;font-weight:600'),close)
    const input=node('input','','box-sizing:border-box;width:100%;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1,#8886);border-radius:9px;background:var(--dsw-alias-bg-layer-1,transparent);color:inherit;font:inherit')
    input.placeholder='搜索插件或操作'
    input.setAttribute('aria-label',input.placeholder)
    const list=node('div','','margin:12px -4px 0;max-height:52vh;overflow:auto;padding:2px 4px')
    const icons={
      'data-space':'M3 6h7l2 2h9v12H3z M3 11h18',
      'video-to-text':'M4 4h16v16H4z M10 8l6 4-6 4z',
      'code-atlas':'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16',
      'project-memory':'M4 7l8-4 8 4-8 4z M4 12l8 4 8-4 M4 17l8 4 8-4',
      'side-chat':'M4 4h16v13h-9l-6 4v-4H4z M8 9h8 M8 13h5',
      'school-mail':'M3 5h18v14H3z M3 6l9 7 9-7',
      'github-workbench':'M6 8v8 M6 16c0-6 12-2 12-8 M3.5 5.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M15.5 5.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M3.5 18.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
      'translate-excel':'M3 6h12 M9 3v3 M6 9l6 7 M13 6Q11 14 3 17 M13 21l4-11 4 11 M15 17h4'
    }
    let current
    function choose(button){
      if(current){current.style.background='transparent';current.lastChild.style.opacity='0'}
      current=button
      if(button){button.style.background='var(--dsw-alias-bg-layer-2,#8882)';button.lastChild.style.opacity='.7'}
    }
    function render(){
      list.replaceChildren()
      for(const [id,name] of Object.entries(linkNames)){
        const active=plugins.has(id)
        if(!(id+name+linkActions[id]).toLowerCase().includes(input.value.trim().toLowerCase()))continue
        const b=node('button','','display:flex;align-items:center;text-align:left;gap:12px;width:100%;padding:9px 12px;border:0;border-radius:9px;background:transparent;color:inherit;cursor:pointer;font:inherit')
        const template=document.createElement('template')
        template.innerHTML='<svg></svg>'
        const svg=template.content.firstChild
        for(const [key,value] of Object.entries({width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true}))svg.setAttribute(key,value)
        const path=document.createElementNS(svg.namespaceURI,'path')
        path.setAttribute('d',icons[id]);svg.append(path)
        const copy=node('span','','flex:1;display:flex;gap:2px 12px;flex-wrap:wrap;align-items:center;justify-content:space-between')
        copy.append(node('span',name,'font-weight:500'),node('span',active?linkActions[id]:'未启用','font-size:12px;color:var(--dsw-alias-label-secondary)'))
        const arrow=node('span','↵','opacity:0')
        arrow.setAttribute('aria-hidden','true')
        b.append(svg,copy,arrow)
        b.disabled=!active
        if(!active){b.style.opacity='.45';b.style.cursor='default'}
        else b.onmouseenter=b.onfocus=()=>choose(b)
        b.onclick=()=>{box.close();try{navigate(id)}catch(e){window.alert(e.message)}}
        list.append(b)
      }
      choose(list.querySelector('button:enabled'))
      if(!list.childElementCount)list.append(node('p','没有匹配的操作','text-align:center;padding:18px;color:var(--dsw-alias-label-secondary)'))
    }
    input.oninput=render
    input.onkeydown=e=>{
      if(e.isComposing)return
      if(e.key==='Enter'){e.preventDefault();current?.click();return}
      if(!['ArrowUp','ArrowDown'].includes(e.key))return
      const items=Array.from(list.querySelectorAll('button:enabled'))
      if(!items.length)return
      e.preventDefault()
      choose(items[(items.indexOf(current)+(e.key==='ArrowUp'?-1:1)+items.length)%items.length])
      current.scrollIntoView({block:'nearest'})
    }
    render()
    box.append(header,input,pending,list,node('small','↑ ↓ 选择　↵ 打开　Esc 关闭','display:block;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1);margin-top:10px;padding-top:10px;font-size:12px'))
    const host=document.querySelector('[data-dsh-workbench]')
    if(!host){listeners.delete(renderPending);return}
    host.append(box);box.showModal();input.focus()
  }
  const keyboard=e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing||!(e.metaKey||e.ctrlKey)||!e.shiftKey||e.altKey||e.code!=='KeyK')return
    e.preventDefault();palette()
  }
  return {plugins,listeners,palette,send,clear,peek(id){return packet?.target===id&&packet.until>Date.now()?packet:null},
    register(id,go){
      if(!plugins.size)window.addEventListener('keydown',keyboard)
      plugins.set(id,go);broadcast()
      return ()=>{
        if(plugins.get(id)!==go)return
        plugins.delete(id)
        if(packet?.target===id||packet?.source===id)clear()
        if(!plugins.size){window.removeEventListener('keydown',keyboard);dialog?.close()}
        broadcast()
      }
    }}
}
function registerLinks(ctx){
  if(typeof window==='undefined'||typeof window.addEventListener!=='function'||typeof document==='undefined')return
  linkHub=window[Symbol.for('dsh.local.link.v1')]??=makeLinkHub()
  ctx.slots.inject('shell.overlay',()=>ctx.slots.register({name:'shell.overlay',id:'workbench-'+linkId,order:190},()=>h('div',{'data-dsh-workbench':linkId,style:{display:'contents'}})))
  ctx.effect(()=>linkHub.register(linkId,()=>{
    const layout=ctx.get?.('layout')||ctx.layout
    if(!layout?.selectPanel)throw Error('当前 DSH 不支持切换面板，请通过左栏打开')
    layout.selectPanel(linkId==='side-chat'?null:linkId==='code-atlas'?'code-atlas-0b9e4e01':linkId)
    if(linkId==='side-chat'){
      const right=ctx.get?.('sidebarRight')
      if(right?.openTab)setTimeout(()=>right.openTab('side-chat'),160)
      else window.alert('请在当前主对话的右侧边栏打开「侧边聊天」。')
    }
  }),'插件工作台')
}
const linkStyle={border:'1px solid var(--dsw-alias-border-l1,#8885)',background:'transparent',borderRadius:7,padding:'5px 9px',color:'inherit',font:'inherit',fontSize:12,cursor:'pointer',margin:2}
function linkOut(target,label,read){
  if(!linkHub?.plugins.has(target))return null
  return h('button',{type:'button',style:linkStyle,onClick:async e=>{
    const b=e.currentTarget;b.disabled=true
    try{linkHub.send(linkId,target,await read())}catch(err){window.alert(err.message)}finally{b.disabled=false}
  }},label)
}
function LinkInbox({accept,caption,disabled}){
  const [,tick]=React.useState(0)
  const refresh=()=>tick(x=>x+1)
  const [error,note]=React.useState(''),[busy,setBusy]=React.useState(false)
  React.useEffect(()=>{if(!linkHub)return;linkHub.listeners.add(refresh);refresh();return ()=>linkHub.listeners.delete(refresh)},[])
  const p=linkHub?.peek(linkId)
  React.useEffect(()=>{note('')},[p])
  if(!p)return null
  return h('section',{'aria-label':'待接收资料',style:{flexShrink:0,padding:'8px 12px',fontSize:13,overflowWrap:'anywhere',borderBottom:'1px solid var(--dsw-alias-border-l1,#8885)'}},
    h('strong',null,'来自'+linkNames[p.source]+' · '),p.item.name.slice(0,96),
    h('button',{type:'button',style:linkStyle,disabled:disabled||busy,onClick:async()=>{
      if(linkHub.peek(linkId)!==p||p.busy)return
      p.busy=true;setBusy(true);note('')
      try{await accept(p.item);if(linkHub.peek(linkId)===p)linkHub.clear()}
      catch(e){note(e.message)}finally{setBusy(false);p.busy=false}
    }},caption),h('button',{type:'button',disabled:busy,style:linkStyle,onClick:()=>{if(linkHub.peek(linkId)===p)linkHub.clear()}},'丢弃'),
    error?h('div',{role:'alert'},error):null)
}
// DSH_LINKS_END
function ResourcePanel(){
  const [data,show]=React.useState(null),[note,tell]=React.useState(''),[busy,wait]=React.useState(false)
  const [options,edit]=React.useState({})
  async function request(body){
    wait(true)
    try{
      const result=await (await fetch('/api/plugin-check/dsh-project-memory?manage=1',{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json','x-dsh-local':'1'},body:JSON.stringify(body)}:{})})).json()
      if(!result.ok)throw Error(result.message)
      show(result);edit(result.settings);tell(result.message||'')
    }catch(e){tell(e.message)}finally{wait(false)}
  }
  const button=(text,body)=>h('button',{type:'button',disabled:busy,style:{cursor:'pointer',border:'1px solid var(--dsw-alias-border-l1)',background:'transparent',color:'inherit',borderRadius:7,padding:'5px 9px',margin:3},onClick:()=>request(body)},text)
  const line=(title,r)=>h('p',null,title+' · 输入 '+r.input+' / 输出 '+r.output+' / 估算 '+r.estimated+' · 缓存 '+r.hits+' 次')
  const numeric=(k,label)=>h('label',{key:k,style:{display:'flex',justifyContent:'space-between',marginBlock:6}},label,h('input',{style:{width:100},type:'number',min:0,value:options[k]??0,onChange:e=>edit({...options,[k]:Number(e.target.value)})}))
  const toggle=(k,label)=>h('label',{style:{display:'block'}},h('input',{type:'checkbox',checked:!!options[k],onChange:e=>edit({...options,[k]:e.target.checked})}),label)
  const model=['dsh-code-atlas','dsh-school-mail','dsh-translate-excel','dsh-video-to-text'].includes('dsh-project-memory')
  return h('details',{onToggle:e=>{if(e.target.open&&!data)request()},style:{fontSize:13,marginBlock:12}},
    h('summary',{style:{cursor:'pointer',fontWeight:600}},'用量与本机备份'),
    h('div',{role:'status'},busy?'处理中…':note),
    data?h('div',null,
      h('p',null,'DSH 进程内存 '+data.rss+' MB'+(model||'dsh-project-memory'==='dsh-data-space'?' · 软上限 '+data.memory.mb+' MB':'')),
      model?h('div',null,h('strong',null,'AI 用量 · tokens / UTC'),
        data.broken?h('div',{role:'alert'},'用量记录损坏，已暂停新调用'):null,
        line('今日',data.today),line('本月',data.month),
        data.last?h('p',null,'上次预计输入 '+data.last.input+' · 输出上限 '+data.last.max+(data.last.blocked?' · 预算不足':' · 合计 '+data.last.spent)):null,
        h('small',null,'预算按预计输入和最大输出预留。未报告用量时按字符估算。0 表示不限。'),
        numeric('task','单次任务'),numeric('day','每天'),numeric('month','每月'),
        toggle('economy','低成本模式 · 每次输出最多 2048'),
        toggle('cache','本机内存复用相同请求 · 最长 5 分钟')):null,
      model||'dsh-project-memory'==='dsh-data-space'?numeric('memory','内存软上限 MB · 0 自动'):null,
      'dsh-project-memory'==='dsh-video-to-text'?h('small',null,'设为 1024 MB 或更低启用单任务、单线程模式。'):null,
      model||'dsh-project-memory'==='dsh-data-space'?button('保存设置',{action:'settings',settings:options}):null,button('刷新'),
      data.backups?h('div',null,h('p',null,'每天自动备份 · 保留最近 7 份'),button('立即备份',{action:'backup'}),
        data.backups.map(id=>h('div',{key:id},new Date(Number(id.slice(0,13))).toLocaleString(),button('校验',{action:'verify',id})))):h('small',null,'不备份 GitHub 账号凭据或仓库源码。')):null)
}
function EnvironmentCheck() {
      const dialog = React.useRef(null)
      const [report,setReport] = React.useState(null)
      const [busy,setBusy] = React.useState(false)
      const zh = typeof document === 'undefined' || (document.documentElement.lang || navigator.language || 'zh').startsWith('zh')
      const tr = (a,b) => zh ? a : b
      const title = tr('环境检查','Environment check')
      const labels = {
        storage:tr('DSH 数据目录可写','Writable DSH home'), model:tr('模型服务接口','Model service'),
        sessions:tr('对话服务','Session service'),credentials:tr('凭据服务','Credential service'),
        platform:tr('自动安装平台支持','Runtime platform support'),engine:tr('记忆引擎','Memory engine'),
        video:tr('解码和 OCR','Video decoding and OCR'),speech:tr('语音模块路径','Speech module path'),
        template:tr('Excel 模板','Excel template'),
      }
      const fixes = {
        storage:tr('检查 DSH 数据目录的写入权限。','Check write access to DSH home.'),
        model:tr('在 DSH 设置中启用模型服务。','Enable model services in DSH.'),
        sessions:tr('重新打开主对话。','Reopen the main conversation.'),
        credentials:tr('请在桌面版启用凭据服务。','Enable the desktop credential service.'),
        reveal:tr('请使用系统文件管理器手动打开路径。','Open the path in a file manager.'),
        git:tr('安装 Git 并重启 DSH。没有 Git 时可用 tar 下载源码快照。','Install Git and restart DSH. With tar, a source snapshot is still available.'),
        tar:tr('安装 tar 以使用归档下载。Git 克隆仍可单独使用。','Install tar for archive downloads. Git can clone independently.'),
        platform:tr('请使用支持的系统和处理器。','Use a supported OS and processor.'),
        engine:tr('检查独立引擎是否已启用且为 0.8.9，或重新安装内置版。','Check standalone engine 0.8.9 or reinstall the bundled version.'),
        video:tr('等待自检结束。若失败，在视频页重试安装。','Wait for validation, then retry on the video page if needed.'),
        speech:tr('检查 DSH 安装包中的 sherpa-onnx-node。','Check sherpa-onnx-node in the DSH installation.'),
        template:tr('重新安装插件，已有词汇表请保留。','Reinstall the plugin and keep existing workbooks.'),
      }
      async function check(){
        setBusy(true)
        try {
          const r=await fetch('/api/plugin-check/dsh-project-memory',{cache:'no-store',signal:AbortSignal.timeout(7000)})
          if (!r.ok) throw Error()
          const data=await r.json()
          if (!Array.isArray(data.checks)) throw Error()
          setReport(data)
        }catch{setReport(false)}finally{setBusy(false)}
      }
      const btn={display:'inline-flex',alignItems:'center',justifyContent:'center',gap:6,padding:'6px 10px',border:'1px solid var(--dsw-alias-border-l1)',borderRadius:8,background:'var(--dsw-alias-bg-base)',color:'var(--dsw-alias-label-primary)',font:'inherit',fontSize:13,cursor:'pointer'}
      const muted={color:'var(--dsw-alias-label-secondary)',fontSize:12,lineHeight:1.65,overflowWrap:'anywhere'}
      return h(React.Fragment,null,
        h('span',{className:'panel-utils'},linkHub?h('button',{type:'button',title:'插件工作台','aria-label':'插件工作台',onClick:()=>linkHub.palette(),style:{...btn,padding:6,width:30,height:30,border:0,color:muted.color}},h('svg',{width:17,height:17,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.5,'aria-hidden':true},...[2,11].flatMap(x=>[2,11].map(y=>h('rect',{key:x+'-'+y,x,y,width:6,height:6,rx:1.5}))))):null,
        h('button',{type:'button',title,'aria-label':title,'aria-haspopup':'dialog',style:{...btn,width:30,height:30,padding:0,flex:'none',border:0,color:muted.color},onClick:()=>{dialog.current.showModal();void check()}},
          h('svg',{width:17,height:17,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':true},h('circle',{cx:12,cy:12,r:9}),h('path',{d:'M12 11v5M12 7.5v.2'}))),
        ),
    h('dialog',{ref:dialog,'aria-label':title,className:'panel-health',style:{background:'var(--dsw-alias-bg-base)',color:'var(--dsw-alias-label-primary)',margin:'auto',width:'min(390px,92vw)',maxHeight:'85vh',padding:22,borderRadius:16,border:'1px solid var(--dsw-alias-border-l1)',boxShadow:'0 12px 48px color-mix(in srgb,var(--dsw-alias-label-primary) 13%,transparent)',textAlign:'left',fontSize:14,lineHeight:1.6,overflow:'auto',whiteSpace:'normal'}},
          h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between'}},h('strong',{style:{fontSize:17}},title),h('button',{type:'button',style:btn,onClick:()=>dialog.current.close()},tr('关闭','Close'))),
          h('div',{'aria-live':'polite',style:{margin:'12px 0'}},busy?tr('检查中…','Checking…'):report===false?tr('无法读取状态，请重启 DSH 后重试。','Restart DSH and try again.'):report?h(React.Fragment,null,
            h('p',{style:{...muted,marginBottom:14}},report.id+' '+report.version+' · '+report.system+' '+report.arch+' · Node '+report.node),
            report.checks.map(item=>h('div',{key:item.label,style:{borderTop:'1px solid var(--dsw-alias-border-l1)',padding:'10px 0'}},
              h('div',{style:{display:'flex',justifyContent:'space-between',gap:12}},labels[item.label]||item.label,h('span',{style:{color:item.ok?'var(--dsw-alias-state-success-primary)':'var(--dsw-alias-state-warn-primary)'}},item.ok?tr('通过','OK'):tr('待处理','Check'))),
              !item.ok?h('div',{style:muted},fixes[item.help]):null)),
            h('p',{style:muted},tr('仅检查本机组件与路径。账号、模型调用和网络连接未测试。','Local components and paths only. Accounts, inference and network access are untested.'))):null),
          h(ResourcePanel),h('button',{type:'button',disabled:busy,onClick:check,style:btn},tr('重新检查','Check again'))))
    }
    const { useEffect, useRef, useState, useReducer } = React

    const NS = 'projectMemory'
    const API = '/api/project-memory'
    const PANEL_ID = 'project-memory'
    const CHANGE_EVENT = 'dsh-project-memory:changed'

    const STRINGS = {
      zh: {
        nav: '记忆与隐私',
        title: '项目记忆边界',
        lead: '管理会话日志上传权限，以及项目和对话之间的记忆共享。',
        refresh: '刷新',
        retry: '重试',
        loading: '正在加载…',
        loadFailed: '加载失败。请确认 DSH 正在运行后重试。',
        savedOnDevice: '设置仅保存在本机',
        cloudTitle: '云端上传与训练',
        cloudTag: '仅本机可控部分',
        cloudToggle: '允许官方请求附带会话日志',
        cloudAllowed: '插件闸门：已放行（本插件不再拦截官方请求附带的会话日志）。',
        cloudBlocked: '已拦截官方模型请求附带的会话日志。',
        cloudNativeOn: 'DSH 原生开关：已开启。',
        cloudNativeOff: 'DSH 原生开关：已关闭。',
        cloudNativeUnknown: 'DSH 原生开关：状态未知。',
        cloudNativeWhere: '原生开关入口：设置 → 通用 → 数据管理 →「在使用官方模型 API 时上传 Session Log」。两处都允许才会附带日志，任一处关闭都不会附带。',
        cloudEffectiveOn: '当前结果：两处都允许，官方请求会附带 dsh_session_log。',
        cloudEffectiveOff: '当前请求不会附带会话日志。',
        cloudEffectiveUnknown: '当前结果：本插件已放行，但无法读取原生开关；请到上述入口确认。',
        cloudImportant: '关闭日志上传后，模型仍会收到你发送的输入。训练数据的使用和退出方式请查看隐私政策。',
        cloudPolicyLink: '查看隐私政策 ↗',
        cloudMailLabel: '训练退出申请：',
        cloudMail: 'harness-privacy@deepseek.com',
        cloudPolicyUrl: 'https://www.deepseek.com/harness/privacy/',
        cloudMailHref: 'mailto:harness-privacy@deepseek.com?subject=DeepSeek%20Harness%20%E8%AE%AD%E7%BB%83%E6%95%B0%E6%8D%AE%E9%80%80%E5%87%BA%E7%94%B3%E8%AF%B7',
        bundledEngine: '内置 dsh-ai-for-memory',
        engineLabel: '记忆引擎',
        engineReady: '{name} v{version} 已连接',
        engineMissing: '记忆引擎加载失败，请检查插件安装是否完整。',
        engineIncompatible: '检测到 dsh-ai-for-memory {version}，但它的内部模块与已验证的 0.8.9 不兼容（{reason}）。请安装已验证版本。',
        engineUnavailable: '记忆引擎暂不可用（{reason}）。',
        engineNote: '在「AI 记忆」中查看内容和检索记录。',
        projectsTitle: '项目与对话记忆',
        projectsLead: '新项目默认独立。查看和检索记忆请打开「AI 记忆」。',
        newProject: '＋ 新建项目',
        editProject: '编辑项目',
        newChat: '新建对话',
        newChatHint: '打开该项目的新对话；在输入框下方选择此对话的记忆是否独立',
        newChatUnavailable: '当前 DSH 没有提供打开新对话的界面服务。',
        projectIndependent: '独立项目记忆',
        projectShared: '共享项目记忆池',
        projectIndependentHint: '仅本项目可见；本项目内设为“已开放”的对话只在本项目内共享。',
        projectSharedHint: '与其他设为共享的项目共用同一个 dsh-ai-for-memory 记忆库；池中项目设为开放的对话也能互相读取。',
        projectSwitchNote: '加入共享前会备份独立记忆。原有独立内容保留在备份中。切回独立前会先撤销本项目对话在池中的读取授权，新记忆从空库开始；旧对话记忆与共享层仍留在共享池，今后加入的项目仍可能读取。',
        projectSharedPoolNote: '此项目当前使用共享项目池；这里的“开放”对话会对池中其他共享项目的开放对话也可读。',
        projectLeaveWarning: '退出共享会撤销本项目对话在池中的读取授权，但共享层无法按项目拆回，仍留在共享池供其他共享项目及未来加入的项目读取。若其中有敏感内容，请先在 AI 记忆面板清理再退出。',
        confirmJoinShared: '将「{title}」设为共享项目记忆？\n\n• 插件会把项目的 .ai-for-memory 换成指向共享池的链接。\n• 无论共享池是否为空，本项目原有独立记忆会先完整备份到 DSH 数据目录再切换，不合并；页面会保留备份路径。\n• 池中所有共享项目的开放对话和共享层可互相读取。\n\n继续吗？',
        confirmLeaveShared: '将「{title}」切回独立项目记忆？\n\n• 会先撤销本项目对话在共享池中的读取授权（其他对话不能再读取它们的旧记忆）。\n• 共享层无法按项目拆回：其中的内容仍留在池中，其他共享项目以及今后加入共享池的项目仍可能读取；请先在 AI 记忆面板检查并清理敏感内容。\n• 旧对话记忆仍留在共享池，不会删除，也不会自动复制回新的独立库。新的独立记忆从空库开始。\n\n继续吗？',
        outcomeTitle: '上次项目记忆切换结果',
        outcomeJoined: '已加入共享项目记忆池。',
        outcomeAdopted: '原有独立记忆已原地成为共享池内容（没有复制或删除）。',
        outcomeBackedUp: '原有独立记忆已备份到：{path}\n备份不会自动恢复；可手动从该目录取回。',
        outcomeLeft: '已退出共享池；已撤销本项目对话在池中的 {count} 个读取授权。旧对话记忆和共享层仍留在共享池。',
        outcomeLeftNoGrants: '已退出共享池；池中没有需要撤销的本项目对话读取授权。旧对话记忆和共享层仍留在共享池。',
        backupNotice: '已切换到共享池。原有独立记忆已备份，未合并。备份位置：{path}',
        badgeIndependent: '独立',
        badgeShared: '共享',
        badgePrivate: '仅自己可读',
        badgeOpen: '全员可读',
        badgeRestricted: '指定 {count} 个可读',
        badgeUnknown: '尚无记录',
        conversationsTitle: '项目内对话',
        conversationCount: '{count} 个对话',
        conversationsEmpty: '这个项目还没有对话。点“新建对话”，然后在输入框下方选择其他对话是否可读取此对话的记忆。',
        conversationIndependentHint: '其他对话不能读取此对话的记忆。注意：此对话自己仍可读取已获授权开放的其他对话，以及当前记忆空间的共享层。',
        conversationSharedHint: '同一记忆空间内所有其他对话都可以读取此对话的记忆。这是“别人读我”的单向授权；本对话仍可读取已开放的其他对话和共享层。',
        conversationRestrictedHint: '只允许指定的 {count} 个对话读取此对话的记忆（单向授权）。名单由 dsh-ai-for-memory 面板管理。',
        conversationUnknownHint: 'dsh-ai-for-memory 尚未为此对话建立记忆记录。若刚从共享池切回独立，旧记忆仍在共享池，不会自动回来。',
        conversationAccessAria: '管理其他对话读取此对话记忆的权限',
        revokeAccessButton: '收回授权',
        confirmMakePublic: '允许同一记忆空间内所有其他对话读取此对话的记忆吗？\n\n这是单向授权：别人能读此对话，不代表此对话能读其他对话。其他已开放对话和共享层，此对话仍然可以读取。',
        confirmRevokePublic: '收回所有其他对话读取此对话记忆的授权吗？\n\n不会删除此对话的记忆。',
        confirmRevokeRestricted: '此对话目前只对 {count} 个指定对话开放（名单由 dsh-ai-for-memory 面板管理）。要移除全部指定授权，变为仅此对话自己可读吗？\n\n不会删除此对话的记忆。',
        untitled: '未命名对话',
        modalNewTitle: '新建项目',
        modalEditTitle: '编辑项目',
        fieldPath: '项目文件夹',
        fieldPathPlaceholder: '输入绝对路径，或选择文件夹',
        browse: '选择文件夹…',
        browsing: '正在选择…',
        fieldPathHint: '必须是已存在的绝对路径。DSH 会把该文件夹登记为一个项目（工作区）。',
        fieldName: '项目名称',
        fieldNamePlaceholder: '默认使用文件夹名',
        fieldNameEditPlaceholder: '输入项目名称',
        fieldIndependent: '项目记忆独立',
        fieldIndependentHintOn: '开启：本项目使用自己的独立记忆库。',
        fieldIndependentHintOff: '关闭：与其他共享项目共用一个记忆池。',
        cancel: '取消',
        createProject: '创建项目',
        saveChanges: '保存修改',
        creating: '正在创建…',
        saving: '正在保存…',
        fieldPathRequired: '请选择或输入项目文件夹。',
        fieldNameRequired: '请输入项目名称。',
        dialogClose: '关闭',
        toastProjectCreated: '项目已创建。可在对话输入框下方选择每个对话的记忆是否独立。',
        toastProjectUpdated: '项目设置已保存。',
        toastTrainingAllowed: '已放行官方请求附带的会话日志。',
        toastTrainingBlocked: '已拦截官方请求附带的会话日志。',
        toastConversationIndependent: '已收回其他对话读取此对话记忆的授权。',
        toastConversationShared: '已授权同一记忆空间内所有其他对话读取此对话的记忆。',
        toastCreateScopeFailed: '项目已创建，但记忆范围没有设置成功：{message} 请在项目详情中重试。',
        chipPrivate: '记忆：仅自己可读',
        chipShared: '记忆：全员可读',
        chipRestricted: '记忆：指定 {count} 个可读',
        chipUnknown: '记忆：尚无记录',
        chipSaving: '记忆：保存中…',
        chipIndependentTitle: '其他对话不能读取此对话的记忆。点击可授权同一记忆空间内所有其他对话读取（单向），会先确认。此对话仍可读取已开放对话和共享层。',
        chipSharedTitle: '同一记忆空间内的所有其他对话都能读取此对话。点击可收回授权（会先确认）。',
        chipRestrictedTitle: '只允许指定的 {count} 个对话读取此对话；名单由 dsh-ai-for-memory 面板管理。点击可收回全部授权（会先确认）。',
        chipUnknownTitle: '引擎尚未为此对话建立记忆记录。点击可授权同一记忆空间内所有其他对话读取此对话的未来记忆（会先确认）。',
        chipNoProject: '记忆：未归入项目',
        chipNoProjectTitle: '这个对话尚未归入项目，只能使用独立的对话记忆，无法选择与其他对话共享。',
        chipEngineUnavailable: '记忆引擎不可用',
        chipUnavailable: '记忆范围暂时不可用',
        errNetwork: '网络请求失败，请确认 DSH 仍在运行。',
        errGeneric: '操作失败，请稍后重试。',
        errInvalidBoolean: '开关值无效。',
        errInvalidTitle: '项目名称无效：请输入 1 到 120 个字符。',
        errInvalidPath: '项目文件夹无效：请输入一个已存在的绝对路径。',
        errInvalidWorkspace: '项目标识无效。请刷新后重试。',
        errInvalidSession: '对话标识无效。请刷新后重试。',
        errProjectNotFound: '找不到这个项目，它可能已在 DSH 中被移除。',
        errNoProject: '这个对话还没有归入项目，暂时无法设置共享。',
        errLinkConflict: '这个项目的记忆目录链接状态异常，插件没有改动它。请先检查 .ai-for-memory 是否为普通目录或指向别处的链接。',
        errPoolUnavailable: '共享记忆池的路径被其他文件占用，无法启用项目间共享。',
        errEngineUnavailable: 'dsh-ai-for-memory 尚未安装或版本不兼容。请先在插件管理中启用已验证的版本。',
        errEngineWriteFailed: '无法更新 dsh-ai-for-memory 的对话共享设置。请稍后重试或查看 DSH 日志。',
        errGrantRevokeFailed: '未能确认共享池中的对话读取授权已全部撤销。为安全起见，插件没有退出共享池；请先在 AI 记忆面板关闭开放设置后重试。',
        errProjectCreateFailed: 'DSH 无法登记这个项目文件夹。请确认路径存在、是绝对路径且可以访问。',
        errProjectUpdateFailed: '无法保存项目设置。请稍后重试。',
        errLinkFailed: '无法启用项目间共享，原有记忆没有被改动。请查看 DSH 日志了解详情。',
        errUnlinkFailed: '无法退出共享池，原有设置保持不变。请查看 DSH 日志了解详情。',
        errInvalidId: '缺少有效的记忆条目 id。',
        errEntryNotFound: '这个记忆条目已不存在。',
        errRequestTooLarge: '请求内容过大。',
        errInvalidJson: '请求内容不是有效的 JSON。',
        errMethodNotAllowed: '当前操作不支持这个请求方法。',
        errNotFound: '找不到请求的接口。',
        errInternalError: '插件内部处理失败，请查看 DSH 日志。',
      },
      en: {
        nav: 'Memory & privacy',
        title: 'Project memory boundaries',
        lead: 'Control the optional session log and let dsh-ai-for-memory share memory by project and conversation boundaries.',
        refresh: 'Refresh',
        retry: 'Retry',
        loading: 'Loading…',
        loadFailed: 'Could not load. Check that DSH is running and try again.',
        savedOnDevice: 'Saved on this device',
        cloudTitle: 'Cloud upload and training',
        cloudTag: 'Only the part this device controls',
        cloudToggle: 'Allow official requests to attach the session log',
        cloudAllowed: 'Plugin gate: allowed (this plugin no longer blocks the session log attached to official requests).',
        cloudBlocked: 'Plugin gate: blocked (this plugin makes official requests omit the dsh_session_log field).',
        cloudNativeOn: 'DSH native setting: on.',
        cloudNativeOff: 'DSH native setting: off.',
        cloudNativeUnknown: 'DSH native setting: unknown.',
        cloudNativeWhere: 'Native switch: Settings → General → Data management → “Upload session log when using the official model API”. The log is attached only when both places allow it; either one off prevents it.',
        cloudEffectiveOn: 'Current result: both allow it, so official requests attach dsh_session_log.',
        cloudEffectiveOff: 'Current result: dsh_session_log will not be attached (at least one place is off).',
        cloudEffectiveUnknown: 'Current result: this plugin allows it, but the native setting could not be read; check the entry above.',
        cloudImportant: 'This is not an opt-out from training on DeepSeek’s servers. Even with this off, the input you send to get a reply still reaches the model service. Whether DeepSeek uses inputs and model outputs for training is governed by its privacy policy.',
        cloudPolicyLink: 'View the privacy policy ↗',
        cloudMailLabel: 'Request a training opt-out: ',
        cloudMail: 'harness-privacy@deepseek.com',
        cloudPolicyUrl: 'https://www.deepseek.com/en/harness/privacy/',
        cloudMailHref: 'mailto:harness-privacy@deepseek.com?subject=DeepSeek%20Harness%20training%20data%20opt-out%20request',
        bundledEngine: 'Bundled dsh-ai-for-memory',
        engineLabel: 'Memory engine',
        engineReady: '{name} v{version} connected',
        engineMissing: 'Memory engine missing. Check the plugin installation.',
        engineIncompatible: 'dsh-ai-for-memory {version} was found, but its internal module is incompatible with the verified 0.8.9 layout ({reason}). Install the verified version.',
        engineUnavailable: 'The memory engine is unavailable ({reason}).',
        engineNote: 'dsh-ai-for-memory stores, retrieves and organizes memories. This page only decides how they are shared across projects and conversations.',
        projectsTitle: 'Project and conversation memory',
        projectsLead: 'A project is a DSH workspace. Projects added through DSH’s native “Add workspace” flow start with independent memory; you can switch them here later. This page stores no memory text; use the engine’s AI memory panel for content and search.',
        newProject: '+ New project',
        editProject: 'Edit project',
        newChat: 'New chat',
        newChatHint: 'Open a new chat in this project; choose its memory independence below the composer',
        newChatUnavailable: 'This DSH client does not provide the service that opens a new chat.',
        projectIndependent: 'Independent project memory',
        projectShared: 'Shared project memory pool',
        projectIndependentHint: 'Visible only inside this project; conversations marked open here share only within this project.',
        projectSharedHint: 'Uses one dsh-ai-for-memory store together with other projects set to shared; conversations opened inside the pool can read each other too.',
        projectSwitchNote: 'Joining creates a private backup of existing project memory before linking to the pool. Leaving first revokes this project’s conversation read grants in the pool, then starts a fresh empty store. Old conversation memory and the shared layer stay in the pool and may still be read by later joiners.',
        projectSharedPoolNote: 'This project uses the shared pool. A conversation marked open here is also readable by open conversations in the pool’s other shared projects.',
        projectLeaveWarning: 'Leaving revokes this project’s conversation read grants in the pool, but the shared layer cannot be split back per project. It stays in the pool and can be read by other shared projects and future joiners. Review or clean sensitive shared-layer content in the AI memory panel before leaving.',
        confirmJoinShared: 'Make “{title}” use the shared project memory pool?\n\n• The plugin replaces the project’s .ai-for-memory with a link to the pool.\n• The existing independent memory is fully backed up in the DSH data directory before linking, never merged; the page keeps the backup path visible.\n• Open conversations and the shared layer are readable across all shared projects in the pool.\n\nContinue?',
        confirmLeaveShared: 'Return “{title}” to independent project memory?\n\n• Read grants for this project’s conversations are revoked from the pool first (other conversations can no longer read their old memory).\n• The shared layer cannot be split back per project: it stays in the pool and may still be read by other shared projects and future joiners. Review sensitive content in the AI memory panel first.\n• Old conversation memory also stays in the pool: it is not deleted or copied into the new independent store, which starts empty.\n\nContinue?',
        outcomeTitle: 'Last project memory switch',
        outcomeJoined: 'Joined the shared project memory pool.',
        outcomeAdopted: 'Existing independent memory became the shared pool in place (nothing copied or deleted).',
        outcomeBackedUp: 'Existing independent memory was backed up to: {path}\nThe backup is not restored automatically; you can retrieve it manually from that folder.',
        outcomeLeft: 'Left the shared pool and revoked {count} read grants for this project’s conversations in the pool. Old conversation memory and the shared layer remain in the pool.',
        outcomeLeftNoGrants: 'Left the shared pool; there were no read grants for this project’s conversations to revoke. Old conversation memory and the shared layer remain in the pool.',
        backupNotice: 'Switched to the shared pool. Existing independent memory was backed up, not merged. Backup: {path}',
        badgeIndependent: 'Independent',
        badgeShared: 'Shared',
        badgePrivate: 'Only this chat',
        badgeOpen: 'Everyone can read',
        badgeRestricted: '{count} named chats can read',
        badgeUnknown: 'No record yet',
        conversationsTitle: 'Conversations in this project',
        conversationCount: 'Conversations: {count}',
        conversationsEmpty: 'This project has no conversations yet. Choose “New chat”, then decide below its composer whether other conversations may read this one’s memory.',
        conversationIndependentHint: 'Other conversations cannot read this conversation’s memory. Note: this conversation can still read other conversations opened to it and the current memory space’s shared layer.',
        conversationSharedHint: 'Every other conversation in the same memory space can read this conversation’s memory. This is a one-way “others read me” grant; this conversation can still read open conversations and the shared layer.',
        conversationRestrictedHint: 'Only {count} named conversations may read this conversation’s memory (a one-way grant). Manage the list in the dsh-ai-for-memory panel.',
        conversationUnknownHint: 'dsh-ai-for-memory has not created a memory record for this conversation yet. If it just left the shared pool, its old memory stays in the pool and does not return automatically.',
        conversationAccessAria: 'Manage which conversations may read this conversation’s memory',
        revokeAccessButton: 'Revoke access',
        confirmMakePublic: 'Allow every other conversation in the same memory space to read this conversation’s memory?\n\nThis is a one-way grant: others reading this conversation does not let it read theirs. Other open conversations and the shared layer are still readable here.',
        confirmRevokePublic: 'Revoke every other conversation’s permission to read this conversation’s memory?\n\nThe memory itself is not deleted.',
        confirmRevokeRestricted: 'This conversation is open only to {count} named conversations (managed in the dsh-ai-for-memory panel). Remove every named grant so only this conversation can read it?\n\nThe memory itself is not deleted.',
        untitled: 'Untitled conversation',
        modalNewTitle: 'New project',
        modalEditTitle: 'Edit project',
        fieldPath: 'Project folder',
        fieldPathPlaceholder: 'Enter an absolute path, or choose a folder',
        browse: 'Choose folder…',
        browsing: 'Choosing…',
        fieldPathHint: 'Must be an existing absolute path. DSH registers this folder as a project (workspace).',
        fieldName: 'Project name',
        fieldNamePlaceholder: 'Uses the folder name by default',
        fieldNameEditPlaceholder: 'Enter a project name',
        fieldIndependent: 'Independent project memory',
        fieldIndependentHintOn: 'On: this project uses its own independent memory store.',
        fieldIndependentHintOff: 'Off: shares one memory pool with other shared projects.',
        cancel: 'Cancel',
        createProject: 'Create project',
        saveChanges: 'Save changes',
        creating: 'Creating…',
        saving: 'Saving…',
        fieldPathRequired: 'Choose or enter a project folder.',
        fieldNameRequired: 'Enter a project name.',
        dialogClose: 'Close',
        toastProjectCreated: 'Project created. Decide each conversation’s memory independence below its composer.',
        toastProjectUpdated: 'Project settings saved.',
        toastTrainingAllowed: 'Official requests may attach the session log again.',
        toastTrainingBlocked: 'Official requests will omit the attached session log.',
        toastConversationIndependent: 'Revoked other conversations’ permission to read this conversation’s memory.',
        toastConversationShared: 'Every other conversation in the same memory space may now read this conversation’s memory.',
        toastCreateScopeFailed: 'The project was created, but its memory scope could not be set: {message} Retry from the project details.',
        chipPrivate: 'Memory: only this chat reads',
        chipShared: 'Memory: everyone can read',
        chipRestricted: 'Memory: {count} named chats can read',
        chipUnknown: 'Memory: no record yet',
        chipSaving: 'Memory: saving…',
        chipIndependentTitle: 'Other conversations cannot read this conversation’s memory. Click to allow every other conversation in the same memory space to read it (one-way, with confirmation). This conversation can still read open conversations and the shared layer.',
        chipSharedTitle: 'Every other conversation in the same memory space can read this conversation. Click to revoke access (with confirmation).',
        chipRestrictedTitle: 'Only {count} named conversations may read this one; manage the list in the dsh-ai-for-memory panel. Click to revoke every grant (with confirmation).',
        chipUnknownTitle: 'The engine has no memory record for this conversation yet. Click to allow every other conversation in the same memory space to read its future memory (with confirmation).',
        chipNoProject: 'Memory: not in a project',
        chipNoProjectTitle: 'This conversation is not in a project yet, so it can only use independent conversation memory and cannot be shared with other conversations.',
        chipEngineUnavailable: 'Memory engine unavailable',
        chipUnavailable: 'Memory scope temporarily unavailable',
        errNetwork: 'The network request failed. Check that DSH is still running.',
        errGeneric: 'The operation failed. Please try again.',
        errInvalidBoolean: 'The switch value is invalid.',
        errInvalidTitle: 'The project name is invalid. Enter 1–120 characters.',
        errInvalidPath: 'The project folder is invalid. Enter an existing absolute path.',
        errInvalidWorkspace: 'The project identifier is invalid. Refresh and try again.',
        errInvalidSession: 'The conversation identifier is invalid. Refresh and try again.',
        errProjectNotFound: 'This project could not be found; it may have been removed from DSH.',
        errNoProject: 'This conversation is not in a project yet, so sharing cannot be set.',
        errLinkConflict: 'The project’s memory directory has an unexpected link state, so it was left unchanged. Check whether .ai-for-memory is a normal folder or a link to somewhere else.',
        errPoolUnavailable: 'The shared memory pool path is occupied by another file, so project sharing cannot be enabled.',
        errEngineUnavailable: 'dsh-ai-for-memory is not installed or its version is incompatible. Enable the verified version in Plugins first.',
        errEngineWriteFailed: 'Could not update dsh-ai-for-memory’s conversation-sharing metadata. Try again, or check the DSH logs.',
        errGrantRevokeFailed: 'Could not confirm that every read grant in the shared pool was revoked. To stay safe, the project was not moved out of the pool. Close the open settings in the AI memory panel, then retry.',
        errProjectCreateFailed: 'DSH could not register this project folder. Check that the path is absolute, exists and is accessible.',
        errProjectUpdateFailed: 'Could not save the project settings. Try again.',
        errLinkFailed: 'Could not enable the shared pool. The existing memory was not changed; check the DSH logs for details.',
        errUnlinkFailed: 'Could not leave the shared pool. Nothing was changed; check the DSH logs for details.',
        errInvalidId: 'The memory entry id is missing or invalid.',
        errEntryNotFound: 'That memory entry no longer exists.',
        errRequestTooLarge: 'The request is too large.',
        errInvalidJson: 'The request is not valid JSON.',
        errMethodNotAllowed: 'This request method is not supported for the operation.',
        errNotFound: 'The requested endpoint was not found.',
        errInternalError: 'The plugin could not finish the operation. Check the DSH logs.',
      },
    }

    const CSS = `
.pm-page, .pm-chip-row, .pm-modal-backdrop, .pm-toast { color:var(--dsw-alias-label-primary); font-family:inherit; font-size:13px; line-height:1.6; }
.pm-page *, .pm-modal-backdrop *, .pm-chip-row * { box-sizing:border-box; }
.pm-page button, .pm-page input, .pm-modal-backdrop button, .pm-modal-backdrop input { font:inherit; color:inherit; }
.pm-page { height:100%; min-height:0; display:flex; flex-direction:column; overflow:hidden; background:var(--dsw-alias-bg-base); }
.pm-top { flex:none; padding:12px clamp(16px,2.8vw,28px); border-bottom:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); }
.pm-top-inner, .pm-wrap { width:100%; max-width:1080px; margin:0 auto; }
.pm-top-inner { display:flex; align-items:center; gap:11px; min-width:0; }
.pm-mark { flex:none; width:36px; height:36px; display:flex; align-items:center; justify-content:center; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-brand-primary); }
.pm-brand { min-width:0; }
.pm-brand h1 { margin:0; font-size:16px; line-height:23px; font-weight:650; letter-spacing:-.01em; }
.pm-brand p { margin:0; color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:18px; }
.pm-top-meta { margin-left:auto; display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:7px; }
.pm-pill { display:inline-flex; align-items:center; gap:4px; min-height:25px; padding:0 8px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:10.5px; line-height:18px; white-space:nowrap; }
.pm-scroll { flex:1; min-height:0; overflow-y:auto; scrollbar-gutter:stable; }
.pm-wrap { padding:20px clamp(16px,2.8vw,28px) 48px; display:flex; flex-direction:column; gap:14px; }
.pm-card { min-width:0; border:1px solid var(--dsw-alias-border-l1); border-radius:16px; background:var(--dsw-alias-bg-layer-1); }
.pm-cloud { padding:16px 18px; display:flex; flex-direction:column; gap:11px; }
.pm-title-row { display:flex; align-items:center; flex-wrap:wrap; gap:7px; }
.pm-h2 { margin:0; font-size:17px; line-height:25px; font-weight:660; letter-spacing:-.01em; }
.pm-h4 { margin:0; font-size:13px; line-height:21px; font-weight:650; }
.pm-tag { display:inline-flex; align-items:center; min-height:19px; padding:0 6px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; color:var(--dsw-alias-label-secondary); background:var(--dsw-alias-bg-base); font-size:9.5px; line-height:16px; white-space:nowrap; }
.pm-tag.is-accent { color:var(--dsw-alias-brand-primary); border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--dsw-alias-border-l1)); }
.pm-tag.is-warn { color:var(--dsw-alias-state-warn-label); border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1)); }
.pm-lead { margin:3px 0 0; color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.75; max-width:780px; }
.pm-cloud-head { display:flex; align-items:flex-start; flex-wrap:wrap; gap:10px 18px; }
.pm-cloud-head > :first-child { flex:1 1 260px; min-width:0; }
.pm-cloud-control { display:flex; align-items:center; gap:10px; margin-left:auto; padding-top:2px; }
.pm-control-label { color:var(--dsw-alias-label-primary); font-size:12px; line-height:20px; font-weight:600; }
.pm-status { margin:0; padding:9px 11px; border-radius:10px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:1.65; }
.pm-status.is-on { border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1)); color:var(--dsw-alias-state-warn-label); }
.pm-status.is-off { border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,var(--dsw-alias-border-l1)); }
.pm-note { padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.75; }
.pm-note.is-warn { border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 32%,var(--dsw-alias-border-l1)); }
.pm-note p { margin:0; }
.pm-note-links { display:flex; flex-wrap:wrap; align-items:center; gap:3px 8px; margin-top:4px; }
.pm-link { color:var(--dsw-alias-brand-primary); text-decoration:none; font-weight:600; overflow-wrap:anywhere; }
.pm-link:hover { text-decoration:underline; }
.pm-link:focus-visible, .pm-btn:focus-visible, .pm-switch:focus-visible, .pm-chip:focus-visible, .pm-project-btn:focus-visible, .pm-close:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pm-engine { display:flex; align-items:flex-start; flex-wrap:wrap; gap:5px 9px; padding:9px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:11px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.65; }
.pm-engine.is-warn { border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--dsw-alias-border-l1)); color:var(--dsw-alias-state-error-primary); }
.pm-engine-dot { flex:none; width:7px; height:7px; margin-top:6px; border-radius:50%; background:var(--dsw-alias-brand-primary); }
.pm-engine.is-warn .pm-engine-dot { background:var(--dsw-alias-state-error-primary); }
.pm-engine-copy { flex:1; min-width:200px; }
.pm-engine strong { color:var(--dsw-alias-label-primary); font-weight:650; }
.pm-engine.is-warn strong { color:var(--dsw-alias-state-error-primary); }
.pm-engine-note { display:block; margin-top:2px; color:var(--dsw-alias-label-secondary); font-size:10.8px; line-height:1.7; }
.pm-section { display:flex; flex-direction:column; gap:10px; }
.pm-section-head { display:flex; align-items:flex-start; flex-wrap:wrap; gap:10px 14px; }
.pm-section-head > :first-child { flex:1 1 260px; min-width:0; }
.pm-section-head > .pm-btn { margin-left:auto; }
.pm-layout { display:grid; grid-template-columns:272px minmax(0,1fr); gap:14px; align-items:start; }
.pm-projects { padding:9px; display:flex; flex-direction:column; gap:3px; }
.pm-project-btn { display:flex; align-items:flex-start; gap:8px; width:100%; padding:9px 8px; border:1px solid transparent; border-radius:10px; background:transparent; text-align:left; cursor:pointer; min-width:0; }
.pm-project-btn:hover { background:var(--dsw-alias-bg-layer-2); }
.pm-project-btn.is-active { border-color:var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2); }
.pm-project-icon { flex:none; width:26px; height:26px; display:inline-flex; align-items:center; justify-content:center; border-radius:8px; color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2)); }
.pm-project-copy { min-width:0; flex:1; display:flex; flex-direction:column; gap:1px; }
.pm-project-name { font-size:12.5px; line-height:19px; font-weight:600; overflow-wrap:anywhere; }
.pm-project-path { margin:0; color:var(--dsw-alias-label-secondary); font-size:10.5px; line-height:16px; word-break:break-all; overflow-wrap:anywhere; }
.pm-project-side { flex:none; display:flex; flex-direction:column; align-items:flex-end; gap:3px; }
.pm-count { color:var(--dsw-alias-label-secondary); font-size:10.5px; line-height:17px; white-space:nowrap; }
.pm-detail { overflow:hidden; }
.pm-detail-head { display:flex; align-items:flex-start; flex-wrap:wrap; gap:10px 14px; padding:16px 18px 13px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.pm-detail-heading { min-width:160px; flex:1 1 240px; }
.pm-detail-title { margin:0; font-size:16px; line-height:24px; font-weight:660; overflow-wrap:anywhere; }
.pm-detail-heading .pm-project-path { margin-top:4px; }
.pm-detail-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-left:auto; }
.pm-detail-body { padding:14px 16px 16px; display:flex; flex-direction:column; gap:14px; }
.pm-scope-box { padding:12px 13px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 38%,var(--dsw-alias-bg-layer-1)); display:flex; flex-direction:column; gap:6px; }
.pm-scope-row { display:flex; align-items:flex-start; gap:12px; }
.pm-scope-copy { flex:1; min-width:0; }
.pm-scope-title { font-size:12.5px; line-height:20px; font-weight:650; }
.pm-muted { margin:2px 0 0; color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.7; }
.pm-fine { margin:0; color:var(--dsw-alias-label-secondary); font-size:10.8px; line-height:1.75; }
.pm-warning { color:var(--dsw-alias-state-warn-label); }
.pm-outcome { display:flex; flex-direction:column; gap:3px; padding:10px 12px; border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--dsw-alias-border-l1)); border-radius:11px; background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1)); }
.pm-outcome-title { font-size:11.5px; line-height:18px; font-weight:650; color:var(--dsw-alias-label-primary); }
.pm-outcome-text { margin:0; color:var(--dsw-alias-label-secondary); font-size:11.2px; line-height:1.75; white-space:pre-wrap; overflow-wrap:anywhere; }
.pm-subsection { display:flex; flex-direction:column; gap:7px; }
.pm-subhead { display:flex; align-items:center; gap:8px; }
.pm-subhead .pm-count { margin-left:auto; }
.pm-sessions { display:flex; flex-direction:column; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; overflow:hidden; background:var(--dsw-alias-bg-base); }
.pm-session-row { display:flex; align-items:flex-start; gap:12px; padding:9px 10px; }
.pm-session-row + .pm-session-row { border-top:1px solid var(--dsw-alias-border-l1); }
.pm-session-main { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.pm-session-title-row { display:flex; align-items:center; flex-wrap:wrap; gap:5px 7px; }
.pm-session-title { font-size:12.3px; line-height:19px; font-weight:600; overflow-wrap:anywhere; }
.pm-session-row .pm-fine { font-size:10.5px; }
.pm-btn { display:inline-flex; align-items:center; justify-content:center; gap:5px; min-height:32px; padding:0 11px; border:1px solid var(--dsw-alias-border-l2); border-radius:9px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-size:12px; line-height:20px; font-weight:600; white-space:nowrap; cursor:pointer; text-decoration:none; }
.pm-btn:hover:not(:disabled) { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); }
.pm-btn.is-primary { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-base); }
.pm-btn.is-primary:hover:not(:disabled) { color:var(--dsw-alias-bg-base); border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 88%,var(--dsw-alias-label-primary)); }
.pm-btn.is-ghost { border-color:transparent; background:transparent; color:var(--dsw-alias-label-secondary); }
.pm-btn.is-ghost:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.pm-btn.is-sm { min-height:28px; padding:0 9px; font-size:11.5px; border-radius:8px; }
.pm-btn:disabled { opacity:.5; cursor:default; }
.pm-switch { flex:none; width:38px; height:22px; padding:0; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; background:var(--dsw-alias-bg-layer-2); position:relative; cursor:pointer; transition:background .15s ease,border-color .15s ease; }
.pm-switch-knob { display:block; width:16px; height:16px; border-radius:50%; background:var(--dsw-alias-label-secondary); position:absolute; top:2px; left:2px; transition:transform .15s ease,background .15s ease; }
.pm-switch.is-on { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); }
.pm-switch.is-on .pm-switch-knob { transform:translateX(16px); background:var(--dsw-alias-bg-base); }
.pm-switch:disabled { opacity:.5; cursor:default; }
.pm-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:40px 22px 44px; text-align:center; color:var(--dsw-alias-label-secondary); }
.pm-empty-icon { width:42px; height:42px; display:flex; align-items:center; justify-content:center; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-brand-primary); }
.pm-empty h3 { margin:0; color:var(--dsw-alias-label-primary); font-size:13px; line-height:21px; font-weight:650; }
.pm-empty p { margin:0; max-width:460px; font-size:11.5px; line-height:1.8; }
.pm-empty-inline { margin:0; padding:14px 12px; border:1px dashed var(--dsw-alias-border-l1); border-radius:10px; color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.8; text-align:center; }
.pm-loading { display:flex; align-items:center; justify-content:center; gap:8px; padding:34px 18px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pm-spinner { flex:none; width:14px; height:14px; border:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent); border-top-color:var(--dsw-alias-brand-primary); border-radius:50%; animation:pm-spin .8s linear infinite; }
@keyframes pm-spin { to { transform:rotate(360deg); } }
.pm-toast { position:fixed; left:50%; bottom:26px; transform:translateX(-50%); z-index:4200; max-width:min(640px,calc(100vw - 32px)); padding:10px 15px; border:1px solid var(--dsw-alias-border-l1); border-radius:11px; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-primary); box-shadow:0 12px 38px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent); font-size:12.5px; line-height:1.65; overflow-wrap:anywhere; }
.pm-toast.is-error { border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1)); }
.pm-modal-backdrop { position:fixed; inset:0; z-index:3500; display:flex; align-items:center; justify-content:center; padding:20px; background:color-mix(in srgb,var(--dsw-alias-label-primary) 27%,transparent); }
.pm-modal { width:min(490px,100%); max-height:90vh; overflow-y:auto; display:flex; flex-direction:column; gap:12px; padding:18px 20px 16px; border:1px solid var(--dsw-alias-border-l1); border-radius:16px; background:var(--dsw-alias-bg-layer-1); box-shadow:0 22px 65px color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent); }
.pm-modal-head { display:flex; align-items:flex-start; gap:10px; }
.pm-modal-head h2 { margin:0; flex:1; font-size:16px; line-height:24px; font-weight:670; overflow-wrap:anywhere; }
.pm-close { flex:none; width:28px; height:28px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:20px; line-height:1; cursor:pointer; }
.pm-close:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.pm-field { display:flex; flex-direction:column; gap:5px; }
.pm-field > label, .pm-field > .pm-field-label { color:var(--dsw-alias-label-secondary); font-size:11.5px; font-weight:600; }
.pm-path-row { display:flex; align-items:center; gap:6px; }
.pm-path-row .pm-input { flex:1; min-width:0; }
.pm-input { display:block; width:100%; height:34px; padding:0 10px; border:1px solid var(--dsw-alias-border-l2); border-radius:9px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-size:12.5px; line-height:1.65; outline:none; }
.pm-input::placeholder { color:var(--dsw-alias-label-secondary); opacity:.78; }
.pm-input:focus { border-color:var(--dsw-alias-brand-primary); }
.pm-field-hint { margin:0; color:var(--dsw-alias-label-secondary); font-size:10.8px; line-height:1.7; }
.pm-field-check { display:flex; align-items:flex-start; gap:10px; padding:10px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:11px; background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 38%,var(--dsw-alias-bg-layer-1)); }
.pm-field-check-copy { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.pm-field-check-title { font-size:12px; line-height:20px; font-weight:600; }
.pm-modal-error { margin:0; color:var(--dsw-alias-state-error-primary); font-size:11.5px; line-height:1.7; }
.pm-modal-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; margin-top:2px; }
.pm-chip-row { display:flex; align-items:center; justify-content:flex-end; gap:6px; padding:3px 6px 0; min-height:0; }
.pm-chip { display:inline-flex; align-items:center; gap:5px; min-height:26px; padding:0 9px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:11px; line-height:18px; font-weight:600; white-space:nowrap; cursor:pointer; }
.pm-chip:hover:not(:disabled) { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); }
.pm-chip.is-independent { color:var(--dsw-alias-brand-primary); border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--dsw-alias-border-l1)); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1)); }
.pm-chip.is-open { color:var(--dsw-alias-state-warn-label); border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1)); background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1)); }
.pm-chip:disabled { opacity:.72; cursor:default; }
.pm-chip-note { color:var(--dsw-alias-state-error-primary); font-size:10.5px; line-height:1.5; }
@media (max-width:860px) {
  .pm-layout { grid-template-columns:minmax(0,1fr); }
  .pm-projects { flex-direction:row; overflow-x:auto; padding-bottom:4px; }
  .pm-project-btn { flex:0 0 auto; min-width:190px; max-width:260px; }
}
@media (max-width:680px) {
  .pm-top { padding-top:10px; padding-bottom:10px; }
  .pm-top-meta .pm-pill { display:none; }
  .pm-wrap { padding-top:14px; }
  .pm-cloud { padding:14px; }
  .pm-detail-head { padding:14px 14px 12px; }
  .pm-detail-body { padding:12px 12px 14px; }
  .pm-modal-backdrop { padding:10px; }
}
@media (prefers-reduced-motion: reduce) {
  .pm-spinner { animation:none; }
  .pm-switch, .pm-switch-knob { transition:none; }
}

/* DSH workspace layout. All sizing follows the panel, including rightbar mode. */
.pm-page {container-type:inline-size;container-name:pm; --gutter:clamp(16px,4cqi,44px);font-size:13px;line-height:1.55}
.pm-page .pm-top {padding:24px var(--gutter) 14px;border:0}
.pm-page .pm-top-inner {max-width:1040px;margin-inline:auto;gap:12px;flex-wrap:wrap}
.pm-page .pm-mark {display:none}
.pm-page .pm-brand h1,.pm-page .pm-brand h2 {font-size:20px;font-weight:600;line-height:28px;margin:0;letter-spacing:0}
.pm-page .pm-brand p {font-size:13px;line-height:20px;white-space:normal;margin-top:4px;color:var(--dsw-alias-label-secondary)}
.pm-page .pm-wrap {width:100%;max-width:calc(1040px + 2 * var(--gutter));margin-inline:auto;padding:12px var(--gutter) 36px}
.pm-page .pm-card {border-radius:12px;box-shadow:none;background:var(--dsw-alias-bg-base)}
.pm-page .pm-btn {font-weight:500;font-size:13px;border-radius:8px;min-height:32px;box-shadow:none}
.pm-page .pm-input {border-radius:8px;font-size:13px}
.pm-page :is(summary,button,a,input,textarea,select):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.pm-page summary{cursor:pointer;font-weight:500;color:var(--dsw-alias-label-secondary)}
.pm-page summary:hover{color:var(--dsw-alias-label-primary)}
@container pm (max-width:600px){
 .pm-page .pm-top{padding:16px 16px 8px}
 .pm-page .pm-top-inner{gap:8px;align-items:flex-start}
 .pm-page .pm-brand{min-width:min(100%,220px)}
 .pm-page .pm-brand h1,.pm-page .pm-brand h2{font-size:18px}
 .pm-page .pm-wrap{padding:10px 16px 24px}
}

.pm-page .pm-wrap{gap:16px}
.pm-page .pm-cloud{padding:16px 18px}
.pm-page .pm-cloud-head,.pm-page .pm-detail-head{flex-wrap:wrap;gap:10px}
.pm-page .pm-status{padding:0;background:none;border:0;font-size:13px;margin:6px 0}
.pm-page .pm-cloud .pm-lead{display:none}
.pm-page .pm-privacy-info{font-size:12px;line-height:20px}
.pm-page .pm-engine{border:0;padding:0 2px;background:none;align-items:baseline;font-size:12px}
.pm-page .pm-engine-note{display:none}
.pm-page .pm-layout{grid-template-columns:minmax(186px,26%) minmax(0,1fr);gap:16px}
.pm-page .pm-projects{padding:0;border:0}
.pm-page .pm-project-btn{padding:12px 10px;border-radius:9px;min-width:0}
.pm-page .pm-project-path{display:block;font-size:12px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:100%;text-align:left}
.pm-page .pm-detail-heading{flex:1 1 180px;min-width:0}
.pm-page .pm-detail-body{padding:14px 16px}
.pm-page .pm-scope-box{background:transparent;border:0;padding:0}
.pm-page .pm-session-row{border-width:0 0 1px;border-radius:0;padding:12px 0}
.pm-page .pm-h2{font-size:15px;font-weight:600}
@container pm (max-width:740px){.pm-page .pm-layout{grid-template-columns:minmax(0,1fr)}.pm-page .pm-section-head,.pm-page .pm-session-row{flex-wrap:wrap}.pm-page .pm-projects{max-height:190px;overflow:auto}.pm-page .pm-detail-actions{flex-wrap:wrap}}

/* Panel rhythm uses DSH theme tokens throughout. */
.pm-page {
  --panel-line:var(--dsw-alias-border-l1);
  --panel-soft:color-mix(in srgb,var(--dsw-alias-label-primary) 3.5%,var(--dsw-alias-bg-base));
  --panel-hover:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,var(--dsw-alias-bg-base));
  --panel-muted:var(--dsw-alias-label-secondary);
  --panel-pad:clamp(14px,2.3cqi,22px);
  font-variant-numeric:tabular-nums;
}
.pm-page .panel-utils{display:inline-flex;align-items:center;gap:1px;flex:none;padding:2px;border-radius:10px;background:var(--panel-soft)}
.pm-page .panel-utils>button{background:transparent!important;border-radius:8px!important}
.pm-page .panel-utils>button:hover{color:var(--dsw-alias-label-primary)!important;background:var(--panel-hover)!important}
.pm-page .panel-health{width:min(448px,92vw)!important;max-height:85dvh;overflow:auto;line-height:1.55;overflow-wrap:anywhere;font-size:13px}
.pm-page .panel-health::backdrop{background:color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.pm-page .panel-health>div:first-child{padding-bottom:10px}
.pm-page .panel-health>div[aria-live] p:first-child{background:var(--panel-soft);padding:9px 12px;border-radius:8px}
.pm-page .panel-health details{padding-block:8px}
.pm-page .panel-health button:not(:disabled):hover{background:var(--panel-hover)!important}
.pm-page .panel-health input{max-width:100%;min-width:0}
.pm-page :where(h1,h2,h3){text-wrap:balance;overflow-wrap:anywhere}
.pm-page :where(button,input,textarea,select,a,summary):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.pm-page :where(input[type=text],input[type=password],input[type=search],textarea,select):enabled:hover{border-color:var(--dsw-alias-border-l2)}
.pm-page :where(input,textarea,select){accent-color:var(--dsw-alias-label-primary)}
.pm-page summary::marker{color:var(--panel-muted);font-size:.85em}
@media (prefers-reduced-motion:no-preference){
  .pm-page :where(button,a,input,textarea,select,summary){transition:background-color .14s,border-color .14s,box-shadow .14s,color .14s}
}
.pm-page .pm-cloud{padding:var(--panel-pad);border-radius:14px}
.pm-page .pm-status{margin:10px 0 6px;line-height:1.65}
.pm-page .pm-engine{padding:10px 14px;border-radius:10px;background:var(--panel-soft);gap:8px;align-items:center}
.pm-page .pm-engine-dot{flex:none}
.pm-page .pm-section-head{gap:10px;align-items:center;flex-wrap:wrap}
.pm-page .pm-project-btn{padding:12px 10px;gap:10px;border-radius:10px;border:1px solid transparent}
.pm-page .pm-project-btn.is-active{background:var(--panel-soft);border-color:var(--panel-line)}
.pm-page .pm-project-name{font-size:13px;font-weight:550}
.pm-page .pm-project-path{font-size:12px;line-height:1.55}
.pm-page .pm-scope-box{border-radius:10px;background:var(--panel-soft);padding:14px}
.pm-page .pm-detail-head{padding:16px 18px;border-bottom:1px solid var(--panel-line)}
.pm-page .pm-detail-body{padding:16px 18px}
.pm-page .pm-detail-title{overflow-wrap:anywhere;line-height:1.55}
@container pm (max-width:560px){.pm-page .pm-detail-head,.pm-page .pm-detail-body{padding:12px}.pm-page .pm-layout{grid-template-columns:1fr}}

`

    const ERROR_KEY_BY_CODE = {
      NETWORK_ERROR: 'errNetwork',
      INVALID_BOOLEAN: 'errInvalidBoolean',
      INVALID_TITLE: 'errInvalidTitle',
      INVALID_PATH: 'errInvalidPath',
      INVALID_WORKSPACE: 'errInvalidWorkspace',
      INVALID_SESSION: 'errInvalidSession',
      INVALID_ID: 'errInvalidId',
      PROJECT_NOT_FOUND: 'errProjectNotFound',
      NO_PROJECT: 'errNoProject',
      LINK_CONFLICT: 'errLinkConflict',
      POOL_UNAVAILABLE: 'errPoolUnavailable',
      ENGINE_UNAVAILABLE: 'errEngineUnavailable',
      ENGINE_WRITE_FAILED: 'errEngineWriteFailed',
      GRANT_REVOKE_FAILED: 'errGrantRevokeFailed',
      PROJECT_CREATE_FAILED: 'errProjectCreateFailed',
      PROJECT_UPDATE_FAILED: 'errProjectUpdateFailed',
      LINK_FAILED: 'errLinkFailed',
      UNLINK_FAILED: 'errUnlinkFailed',
      ENTRY_NOT_FOUND: 'errEntryNotFound',
      REQUEST_TOO_LARGE: 'errRequestTooLarge',
      INVALID_JSON: 'errInvalidJson',
      METHOD_NOT_ALLOWED: 'errMethodNotAllowed',
      NOT_FOUND: 'errNotFound',
      INTERNAL_ERROR: 'errInternalError',
    }

    function errorText(t, error) {
      const code = error && typeof error.code === 'string' ? error.code : ''
      if (code !== '' && ERROR_KEY_BY_CODE[code]) return t(ERROR_KEY_BY_CODE[code])
      if (error && typeof error.message === 'string' && error.message !== '') return error.message
      return t('errGeneric')
    }

    async function apiRequest(path, options) {
      let response
      try {
        response = await fetch(API + path, {
          credentials: 'same-origin',
          cache: 'no-store',
          ...(options || {}),
          headers: {
            accept: 'application/json',
            ...(options && typeof options.body === 'string' ? { 'content-type': 'application/json' } : {}),
            ...(options && options.headers ? options.headers : {}),
          },
        })
      } catch (cause) {
        const error = new Error('Network request failed')
        error.code = 'NETWORK_ERROR'
        error.cause = cause
        throw error
      }
      let payload
      try { payload = await response.json() } catch { payload = undefined }
      if (!response.ok || !payload || payload.ok !== true) {
        const info = payload && payload.error ? payload.error : {}
        const error = new Error(info.message || `HTTP ${response.status}`)
        error.code = info.code || `HTTP_${response.status}`
        error.status = response.status
        throw error
      }
      return payload
    }

    function apiPost(path, body) {
      return apiRequest(path, { method: 'POST', body: JSON.stringify(body || {}) })
    }

    function confirmAction(message) {
      try { return window.confirm(message) === true } catch { return false }
    }

    /**
     * Ask before changing an engine grant, then call the policy endpoint.
     * Returns null when the user cancels or the mode needs no action.
     */
    async function requestConversationAccessChange({ t, sessionId, mode, viewers }) {
      let independent
      if (mode === 'private' || mode === 'unknown') {
        if (!confirmAction(t('confirmMakePublic'))) return null
        independent = false
      } else if (mode === 'public') {
        if (!confirmAction(t('confirmRevokePublic'))) return null
        independent = true
      } else if (mode === 'restricted') {
        if (!confirmAction(t('confirmRevokeRestricted', { count: viewers || 0 }))) return null
        independent = true
      } else {
        return null
      }
      return apiPost('/conversations/update', { sessionId, independent })
    }

    function folderName(value) {
      const parts = String(value || '').split(/[\\/]+/u).filter(Boolean)
      return parts.length > 0 ? parts[parts.length - 1] : ''
    }

    function BrandGlyph({ size = 20 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true, focusable: false },
        h('rect', { x: 6.2, y: 4.8, width: 21, height: 24.5, rx: 6.4, fill: 'currentColor', opacity: .16 }),
        h('rect', { x: 8.2, y: 6.8, width: 21, height: 24.5, rx: 6.4, stroke: 'currentColor', strokeWidth: 1.8 }),
        h('circle', { cx: 13.1, cy: 15.2, r: 1.75, fill: 'currentColor' }),
        h('circle', { cx: 22.8, cy: 12.6, r: 1.75, fill: 'currentColor' }),
        h('circle', { cx: 17.8, cy: 21.3, r: 1.75, fill: 'currentColor' }),
        h('path', { d: 'm14.4 14.8 7.1-1.8M14.1 16.4l2.8 4.1M21.2 13.9l-2.3 5.8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
        h('rect', { x: 21.3, y: 21.6, width: 10.4, height: 8.6, rx: 2.2, fill: 'var(--dsw-alias-bg-layer-1)', stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M24 21.4v-1.5a2.5 2.5 0 0 1 5 0v1.7M26.5 25.1v2.1', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      )
    }

    function FolderGlyph({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true, focusable: false },
        h('path', { d: 'M2.5 6.6c0-1 .8-1.8 1.8-1.8h3.5c.6 0 1.1.2 1.5.6l1 1c.3.3.7.5 1.2.5h4.8c1 0 1.8.8 1.8 1.8v5.9c0 1-.8 1.8-1.8 1.8H4.3c-1 0-1.8-.8-1.8-1.8V6.6Z', stroke: 'currentColor', strokeWidth: 1.45, strokeLinejoin: 'round' }),
        h('path', { d: 'M2.6 7.6h14.8', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' }),
      )
    }

    function LockGlyph({ size = 13 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true, focusable: false },
        h('rect', { x: 4.2, y: 8.8, width: 11.6, height: 8, rx: 2.3, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M6.8 8.8V6.8a3.2 3.2 0 0 1 6.4 0v2.1M10 11.7v2.3', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
      )
    }

    function Switch({ checked, onChange, disabled, ariaLabel }) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': checked === true, 'aria-label': ariaLabel,
        className: 'pm-switch' + (checked ? ' is-on' : ''), disabled: Boolean(disabled),
        onClick: () => onChange(!checked),
      }, h('span', { className: 'pm-switch-knob', 'aria-hidden': true }))
    }

    function Spinner({ label }) {
      return h('div', { className: 'pm-loading', role: 'status' },
        h('span', { className: 'pm-spinner', 'aria-hidden': true }),
        h('span', null, label),
      )
    }

    function ProjectModal({ t, mode, project, appCtx, onClose, onSubmit }) {
      const [path, setPath] = useState(project ? project.path : '')
      const [title, setTitle] = useState(project ? project.title : '')
      const [independent, setIndependent] = useState(project ? project.independent === true : true)
      const [busy, setBusy] = useState(false)
      const [picking, setPicking] = useState(false)
      const [error, setError] = useState('')
      const dialogRef = useRef(null)
      const previousFocus = useRef(null)

      useEffect(() => {
        previousFocus.current = typeof document !== 'undefined' ? document.activeElement : null
        const dialog = dialogRef.current
        const firstInput = dialog ? dialog.querySelector('input') : null
        if (firstInput && typeof firstInput.focus === 'function') firstInput.focus()
        else if (dialog && typeof dialog.focus === 'function') dialog.focus()
        return () => {
          const previous = previousFocus.current
          if (previous && previous.isConnected && typeof previous.focus === 'function') {
            try { previous.focus() } catch { /* the opener may have unmounted */ }
          }
        }
      }, [])

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !busy && !picking) { event.preventDefault(); onClose() }
          if (event.key !== 'Tab') return
          const dialog = dialogRef.current
          if (!dialog) return
          const nodes = [...dialog.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          )].filter(node => node.getClientRects().length > 0)
          if (nodes.length === 0) { event.preventDefault(); dialog.focus(); return }
          const first = nodes[0]
          const last = nodes[nodes.length - 1]
          const active = document.activeElement
          if (event.shiftKey) {
            if (active === first || !dialog.contains(active)) { event.preventDefault(); last.focus() }
          } else if (active === last) {
            event.preventDefault()
            first.focus()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [busy, picking, onClose])

      async function pickFolder() {
        if (busy || picking) return
        const ui = appCtx.get('uiWorkspace')
        if (!ui || typeof ui.pickDirectory !== 'function') { setError(t('errGeneric')); return }
        setPicking(true)
        setError('')
        try {
          const chosen = await ui.pickDirectory()
          if (typeof chosen === 'string' && chosen !== '') {
            setPath(chosen)
            setTitle(current => current.trim() !== '' ? current : folderName(chosen))
          }
        } catch (cause) {
          setError(errorText(t, cause))
        } finally {
          setPicking(false)
        }
      }

      async function submit(event) {
        event.preventDefault()
        if (busy) return
        const trimmedPath = path.trim()
        const trimmedTitle = title.trim()
        if (mode === 'create' && trimmedPath === '') { setError(t('fieldPathRequired')); return }
        if (mode === 'edit' && trimmedTitle === '') { setError(t('fieldNameRequired')); return }
        const payload = mode === 'create'
          ? { path: trimmedPath, title: trimmedTitle === '' ? undefined : trimmedTitle, independent }
          : { workspaceId: project.id, title: trimmedTitle, independent }
        setBusy(true)
        setError('')
        try {
          await onSubmit(payload)
        } catch (cause) {
          setError(errorText(t, cause))
          setBusy(false)
        }
      }

      return h('div', {
        className: 'pm-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget && !busy && !picking) onClose() },
      },
        h('form', {
          className: 'pm-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pm-modal-title',
          tabIndex: -1, ref: dialogRef, onSubmit: submit,
        },
          h('div', { className: 'pm-modal-head' },
            h('h2', { id: 'pm-modal-title' }, t(mode === 'create' ? 'modalNewTitle' : 'modalEditTitle')),
            h('button', { type: 'button', className: 'pm-close', 'aria-label': t('dialogClose'), disabled: busy || picking, onClick: onClose }, '×'),
          ),
          mode === 'create' ? h('div', { className: 'pm-field' },
            h('label', { htmlFor: 'pm-project-path' }, t('fieldPath')),
            h('div', { className: 'pm-path-row' },
              h('input', {
                id: 'pm-project-path', className: 'pm-input', type: 'text', value: path,
                placeholder: t('fieldPathPlaceholder'), autoComplete: 'off', spellCheck: false,
                onChange: event => setPath(event.target.value),
              }),
              h('button', { type: 'button', className: 'pm-btn is-sm', disabled: picking || busy, onClick: pickFolder },
                picking ? t('browsing') : t('browse')),
            ),
            h('p', { className: 'pm-field-hint' }, t('fieldPathHint')),
          ) : h('div', { className: 'pm-field' },
            h('span', { className: 'pm-field-label' }, t('fieldPath')),
            h('p', { className: 'pm-project-path' }, project ? project.path : ''),
          ),
          h('div', { className: 'pm-field' },
            h('label', { htmlFor: 'pm-project-title' }, t('fieldName')),
            h('input', {
              id: 'pm-project-title', className: 'pm-input', type: 'text', value: title,
              maxLength: 120, autoComplete: 'off',
              placeholder: t(mode === 'create' ? 'fieldNamePlaceholder' : 'fieldNameEditPlaceholder'),
              onChange: event => setTitle(event.target.value),
            }),
          ),
          h('div', { className: 'pm-field-check' },
            h('div', { className: 'pm-field-check-copy' },
              h('span', { className: 'pm-field-check-title' }, t('fieldIndependent')),
              h('p', { className: 'pm-field-hint' }, t(independent ? 'fieldIndependentHintOn' : 'fieldIndependentHintOff')),
            ),
            h(Switch, {
              checked: independent, onChange: setIndependent, disabled: busy || picking,
              ariaLabel: t('fieldIndependent'),
            }),
          ),
          mode === 'edit' || !independent
            ? h('p', { className: 'pm-field-hint' + (independent ? '' : ' pm-warning') }, t('projectSwitchNote'))
            : null,
          error ? h('p', { className: 'pm-modal-error', role: 'alert' }, error) : null,
          h('div', { className: 'pm-modal-actions' },
            h('button', { type: 'button', className: 'pm-btn', disabled: busy, onClick: onClose }, t('cancel')),
            h('button', { type: 'submit', className: 'pm-btn is-primary', disabled: busy || picking },
              busy ? t(mode === 'create' ? 'creating' : 'saving') : t(mode === 'create' ? 'createProject' : 'saveChanges')),
          ),
        ),
      )
    }

    function ProjectMemoryPage({ appCtx }) {
      const ctx = appCtx
      const [, forceLocale] = useReducer(value => value + 1, 0)
      useEffect(() => ctx.locale.subscribe(() => forceLocale()), [ctx])
      const t = ctx.locale.bind(NS)

      const [audit,report]=useState({})
      async function maintain(p,op,id){
        if(op==='restore'&&!window.confirm('请先停止该项目的任务。将备份当前独立记忆，再恢复所选版本。'))return
        try{
          const r=await apiPost('/maintain',{workspaceId:p.id,op,id})
          setSnapshot(r.state);report({...audit,[p.id]:r.result})
        }catch(e){report({...audit,[p.id]:{error:e.message}})}
      }
      const action=(p,name,op,id)=>h('button',{key:op+id,className:'pm-btn is-sm',onClick:()=>maintain(p,op,id)},name)
      const [snapshot, setSnapshot] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [selectedId, setSelectedId] = useState(null)
      const [busyKey, setBusyKey] = useState('')
      const [dialog, setDialog] = useState(null)
      const [notice, setNotice] = useState(null)
      const mounted = useRef(true)

      useEffect(() => () => { mounted.current = false }, [])
      useEffect(() => {
        if (!notice) return undefined
        const timer = setTimeout(() => setNotice(null), notice.kind === 'error' ? 6500 : 4200)
        return () => clearTimeout(timer)
      }, [notice])

      function showNotice(kind, text) {
        setNotice({ kind, text, nonce: Date.now() + Math.random() })
      }

      async function reload(showSpinner) {
        if (showSpinner) { setLoading(true); setLoadError('') }
        try {
          const res = await apiRequest('/state')
          if (!mounted.current) return
          setSnapshot(res.state)
          setLoadError('')
        } catch (cause) {
          if (!mounted.current) return
          if (showSpinner) setLoadError(errorText(t, cause))
          else showNotice('error', errorText(t, cause))
        } finally {
          if (mounted.current && showSpinner) setLoading(false)
        }
      }

      useEffect(() => { void reload(true) }, [])

      const projects = snapshot && Array.isArray(snapshot.projects) ? snapshot.projects : []
      const selected = projects.find(project => project.id === selectedId) || projects[0] || null
      const training = snapshot && snapshot.training ? snapshot.training : { allowed: false }
      const engine = snapshot && snapshot.engine ? snapshot.engine : { available: false, name: 'dsh-ai-for-memory', version: null }
      const nativeKnown = training.nativeKnown === true
      const nativeEnabled = training.nativeEnabled === true
      const effectiveAllowed = training.allowed === true && nativeEnabled
      const effectiveKey = training.allowed !== true
        ? 'cloudEffectiveOff'
        : !nativeKnown ? 'cloudEffectiveUnknown' : nativeEnabled ? 'cloudEffectiveOn' : 'cloudEffectiveOff'
      const nativeKey = !nativeKnown ? 'cloudNativeUnknown' : nativeEnabled ? 'cloudNativeOn' : 'cloudNativeOff'

      async function afterChange(res, message) {
        if (!mounted.current) return
        setSnapshot(res.state)
        if (message) showNotice('ok', message)
        window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
      }

      async function toggleTraining(allowed) {
        if (busyKey === 'training') return
        setBusyKey('training')
        try {
          const res = await apiPost('/training', { allowed })
          await afterChange(res, t(allowed ? 'toastTrainingAllowed' : 'toastTrainingBlocked'))
        } catch (cause) {
          if (mounted.current) showNotice('error', errorText(t, cause))
        } finally {
          if (mounted.current) setBusyKey('')
        }
      }

      async function toggleProject(project, independent) {
        const key = 'project:' + project.id
        if (busyKey === key) return
        if (!confirmAction(t(independent ? 'confirmLeaveShared' : 'confirmJoinShared', { title: project.title }))) return
        setBusyKey(key)
        try {
          const res = await apiPost('/projects/update', { workspaceId: project.id, independent })
          await afterChange(res, t('toastProjectUpdated'))
        } catch (cause) {
          if (mounted.current) showNotice('error', errorText(t, cause))
        } finally {
          if (mounted.current) setBusyKey('')
        }
      }

      async function changeConversationAccess(session) {
        const key = 'conv:' + session.id
        if (busyKey === key) return
        setBusyKey(key)
        try {
          const res = await requestConversationAccessChange({
            t, sessionId: session.id, mode: session.mode, viewers: session.viewers || 0,
          })
          if (!res) return
          await afterChange(res, t(res.scope.mode === 'public' ? 'toastConversationShared' : 'toastConversationIndependent'))
        } catch (cause) {
          if (mounted.current) showNotice('error', errorText(t, cause))
        } finally {
          if (mounted.current) setBusyKey('')
        }
      }

      async function handleProjectSubmit(payload) {
        const creating = dialog && dialog.mode === 'create'
        if (!creating && payload.independent === dialog.project.independent) {
          // Title-only edit: no store move and therefore no consent dialog.
        } else if (payload.independent === false) {
          if (!confirmAction(t('confirmJoinShared', {
            title: payload.title || (creating ? folderName(payload.path) : dialog.project.title),
          }))) return
        } else if (payload.independent === true && !creating && dialog.project.independent === false) {
          if (!confirmAction(t('confirmLeaveShared', { title: payload.title || dialog.project.title }))) return
        }
        const res = await apiPost(creating ? '/projects/create' : '/projects/update', payload)
        if (!mounted.current) return
        setSnapshot(res.state)
        setSelectedId(res.workspaceId)
        setDialog(null)
        if (res.warning) {
          showNotice('error', t('toastCreateScopeFailed', { message: errorText(t, res.warning) }))
        } else {
          showNotice('ok', creating ? t('toastProjectCreated') : t('toastProjectUpdated'))
        }
        window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
      }

      function startNewConversation(workspaceId) {
        const ui = ctx.get('uiWorkspace')
        if (!ui || typeof ui.startSession !== 'function') { showNotice('error', t('newChatUnavailable')); return }
        try { ui.startSession(workspaceId) } catch (cause) { showNotice('error', errorText(t, cause)) }
      }

      function renderSessionRow(session, project) {
        const title = session.title || t('untitled')
        const mode = session.known === true ? session.mode : 'unknown'
        const tag = mode === 'private'
          ? { key: 'badgePrivate', tone: ' is-accent' }
          : mode === 'public' ? { key: 'badgeOpen', tone: ' is-warn' }
            : mode === 'restricted' ? { key: 'badgeRestricted', tone: ' is-warn' }
              : { key: 'badgeUnknown', tone: '' }
        const hintKey = mode === 'private'
          ? 'conversationIndependentHint'
          : mode === 'public' ? 'conversationSharedHint'
            : mode === 'restricted' ? 'conversationRestrictedHint'
              : 'conversationUnknownHint'
        const hint = t(hintKey, { count: session.viewers || 0 })
          + ((mode === 'public' || mode === 'restricted') && !project.independent ? ' ' + t('projectSharedPoolNote') : '')
        const control = mode === 'restricted'
          ? h('button', {
            type: 'button', className: 'pm-btn is-sm',
            disabled: busyKey === 'conv:' + session.id || !engine.available,
            onClick: () => changeConversationAccess(session),
          }, t('revokeAccessButton'))
          : h(Switch, {
            checked: mode === 'public',
            disabled: busyKey === 'conv:' + session.id || !engine.available,
            ariaLabel: t('conversationAccessAria') + ': ' + title,
            onChange: () => changeConversationAccess(session),
          })
        return h('div', { key: session.id, className: 'pm-session-row' },
          h('div', { className: 'pm-session-main' },
            h('div', { className: 'pm-session-title-row' },
              h('span', { className: 'pm-session-title', title }, title),
              h('span', { className: 'pm-tag' + tag.tone }, t(tag.key, { count: session.viewers || 0 })),
            ),
            h('p', { className: 'pm-fine' }, hint),
          ),
          engine.source==='bundled'?action(project,session.paused?'恢复记忆':'暂停记忆',session.paused?'resume':'pause',session.id):null,
          control,
        )
      }

      function renderProjectOutcome(project) {
        const outcome = project.lastOutcome
        if (!outcome) return null
        let text
        if(outcome.status==='sharing-paused')text='检测到上次切换中断或设置与目录不一致，已暂停共享。请检查备份后再启用。'
        else if (outcome.action === 'join') {
          if (outcome.backupPath) text = t('outcomeBackedUp', { path: outcome.backupPath })
          else if (outcome.status === 'adopted-existing-as-pool') text = t('outcomeAdopted')
          else text = t('outcomeJoined')
        } else {
          text = outcome.revoked > 0 ? t('outcomeLeft', { count: outcome.revoked }) : t('outcomeLeftNoGrants')
          if (outcome.backupPath) text += '\n' + t('outcomeBackedUp', { path: outcome.backupPath })
        }
        return h('div', { className: 'pm-outcome', role: 'status' },
          h('div', { className: 'pm-outcome-title' }, t('outcomeTitle')),
          h('p', { className: 'pm-outcome-text' }, text),
        )
      }

      function renderProjectDetail() {
        const p = selected
        const canStart = Boolean(ctx.get('uiWorkspace') && typeof ctx.get('uiWorkspace').startSession === 'function')
        return h('section', { className: 'pm-card pm-detail', 'aria-label': p.title },
          h('div', { className: 'pm-detail-head' },
            h('div', { className: 'pm-detail-heading' },
              h('div', { className: 'pm-title-row' },
                h('h3', { className: 'pm-detail-title' }, p.title),
                h('span', { className: 'pm-tag' + (p.independent ? ' is-accent' : ' is-warn') },
                  t(p.independent ? 'projectIndependent' : 'projectShared')),
              ),
              h('p', { className: 'pm-project-path', title: p.path }, p.path),
            ),
            h('div', { className: 'pm-detail-actions' },
              h('button', { type: 'button', className: 'pm-btn is-sm', onClick: () => setDialog({ mode: 'edit', project: p }) }, t('editProject')),
              h('button', {
                type: 'button', className: 'pm-btn is-primary is-sm', title: t('newChatHint'),
                disabled: !canStart, onClick: () => startNewConversation(p.id),
              }, t('newChat')),
            ),
          ),
          h('div', { className: 'pm-detail-body' },
            h('div', { className: 'pm-scope-box' },
              h('div', { className: 'pm-scope-row' },
                h('div', { className: 'pm-scope-copy' },
                  h('div', { className: 'pm-scope-title' }, t(p.independent ? 'projectIndependent' : 'projectShared')),
                  h('p', { className: 'pm-muted' }, t(p.independent ? 'projectIndependentHint' : 'projectSharedHint')),
                ),
                h(Switch, {
                  checked: p.independent, disabled: busyKey === 'project:' + p.id,
                  ariaLabel: t('fieldIndependent'),
                  onChange: value => toggleProject(p, value),
                }),
              ),
              h('p', { className: 'pm-fine' }, t('projectSwitchNote')),
              !p.independent ? h('p', { className: 'pm-fine pm-warning' }, t('projectLeaveWarning')) : null,
            ),
            p.locked?h('div',{role:'alert'},'记忆切换已锁定。请先停止相关任务，确认项目目录可用、磁盘空间充足。重试会核验快照并在冲突时尝试退出共享。',action(p,'重试恢复','retry'),audit[p.id]?.error):null,
            renderProjectOutcome(p),
            h('details',{className:'pm-subsection'},h('summary',null,'空间、备份与共享关系'),
              h('p',null,'引擎 '+(engine.version||'未知')+(engine.available?' · 兼容':' · 不可用 '+engine.reason)),
              h('p',null,p.independent?p.title+' · 独立':projects.filter(x=>!x.independent).map(x=>x.title).join(' ↔ ')),
              action(p,'分析空间与来源','inspect'),action(p,'创建备份','backup'),audit[p.id]?.error,
              audit[p.id]?.list?h('div',{style:{maxHeight:250,overflow:'auto'}},
                h('p',null,(audit[p.id].verified?'校验通过 · ':'')+audit[p.id].count+' 文件 · '+audit[p.id].bytes+' 字节 · 仅可恢复独立备份'),
                audit[p.id].snapshots.map(x=>h('div',{key:x.id},new Date(Number(x.id.split('-')[0])).toLocaleString(),x.damaged?' · 元数据损坏':x.empty?' · 空快照':x.shared?' · 共享池离线备份':p.independent?action(p,'恢复','restore',x.id):' · 独立备份',!x.empty?action(p,'校验','verify',x.id):null,h('p',{style:{overflowWrap:'anywhere'}},x.path))),
                audit[p.id].records.map(x=>h('p',{key:x.source},x.source+' '+x.origin+(x.duplicate?' · 可与 '+x.duplicate+' 合并':'')+(x.old?' · 超过 180 天，建议复核清理':'')))):null),

            h('div', { className: 'pm-subsection' },
              h('div', { className: 'pm-subhead' },
                h('h4', { className: 'pm-h4' }, t('conversationsTitle')),
                h('span', { className: 'pm-count' }, t('conversationCount', { count: p.sessions.length })),
              ),
              p.sessions.length === 0
                ? h('p', { className: 'pm-empty-inline' }, t('conversationsEmpty'))
                : h('div', { className: 'pm-sessions' }, p.sessions.map(session => renderSessionRow(session, p))),
            ),
          ),
        )
      }

      function renderProjects() {
        if (projects.length === 0) {
          return h('div', { className: 'pm-card pm-empty' },
            h('div', { className: 'pm-empty-icon', 'aria-hidden': true }, h(FolderGlyph, { size: 22 })),
            h('p', null, t('projectsLead')),
            h('button', { type: 'button', className: 'pm-btn is-primary', onClick: () => setDialog({ mode: 'create' }) }, t('newProject')),
          )
        }
        return h('div', { className: 'pm-layout' },
          h('nav', { className: 'pm-card pm-projects', 'aria-label': t('projectsTitle') },
            h('details',{style:{marginBlock:10,fontSize:13}},h('summary',null,'共享检查 · '+projects.filter(x=>!x.independent).length+' 个共享项目'),
              ...projects.map(p=>h('p',{key:p.id},p.title+' · '+(p.locked?'恢复锁定':p.independent?'独立':'共享池')+' · 公开会话 '+p.sessions.filter(x=>x.public).length+' · 指定共享 '+p.sessions.filter(x=>x.viewers>0&&!x.public).length)),
              h('small',null,'手动转交的资料不会自动写入记忆。接收前请核对当前项目。')),
            projects.map(project => h('button', {
              key: project.id, type: 'button',
              className: 'pm-project-btn' + (selected && selected.id === project.id ? ' is-active' : ''),
              'aria-current': selected && selected.id === project.id ? 'true' : undefined,
              onClick: () => setSelectedId(project.id),
            },
              h('span', { className: 'pm-project-icon', 'aria-hidden': true }, h(FolderGlyph, { size: 18 })),
              h('span', { className: 'pm-project-copy' },
                h('span', { className: 'pm-project-name' }, project.title),
                h('span', { className: 'pm-project-path', title: project.path }, project.path),
              ),
              h('span', { className: 'pm-project-side' },
                h('span', { className: 'pm-tag' + (project.independent ? ' is-accent' : ' is-warn') },
                  t(project.independent ? 'badgeIndependent' : 'badgeShared')),
                h('span', { className: 'pm-count' }, t('conversationCount', { count: project.sessions.length })),
              ),
            )),
          ),
          renderProjectDetail(),
        )
      }

      let body
      if (!snapshot && loading) {
        body = h('div', { className: 'pm-card' }, h(Spinner, { label: t('loading') }))
      } else if (!snapshot && loadError) {
        body = h('div', { className: 'pm-card pm-empty' },
          h('div', { className: 'pm-empty-icon', 'aria-hidden': true }, h(BrandGlyph, { size: 22 })),
          h('h3', null, t('loadFailed')),
          h('p', { role: 'alert' }, loadError),
          h('button', { type: 'button', className: 'pm-btn is-primary', onClick: () => reload(true) }, t('retry')),
        )
      } else {
        let engineText
        if (engine.available) {
          engineText = t('engineReady', { name: engine.source === 'bundled' ? t('bundledEngine') : engine.name || 'dsh-ai-for-memory', version: engine.version || '?' })
        } else if (engine.reason === 'not-installed' || engine.reason === 'no-profile') {
          engineText = t('engineMissing')
        } else if (typeof engine.reason === 'string' && engine.reason.startsWith('incompatible')) {
          engineText = t('engineIncompatible', { version: engine.version || '?', reason: engine.reason })
        } else {
          engineText = t('engineUnavailable', { reason: engine.reason || 'unknown' })
        }
        body = [
          h('section', { key: 'cloud', className: 'pm-card pm-cloud', 'aria-labelledby': 'pm-cloud-title' },
            h('div', { className: 'pm-cloud-head' },
              h('div', null,
                h('div', { className: 'pm-title-row' },
                  h('h2', { id: 'pm-cloud-title', className: 'pm-h2' }, t('cloudTitle')),
                  h('span', { className: 'pm-tag' }, t('cloudTag')),
                ),
                h('p', { className: 'pm-lead' }, t(training.allowed ? 'cloudAllowed' : 'cloudBlocked')),
              ),
              h('div', { className: 'pm-cloud-control' },
                h('span', { className: 'pm-control-label' }, t('cloudToggle')),
                h(Switch, {
                  checked: training.allowed === true, disabled: busyKey === 'training',
                  ariaLabel: t('cloudToggle'), onChange: toggleTraining,
                }),
              ),
            ),
            h('p', { className: 'pm-status ' + (effectiveAllowed ? 'is-on' : 'is-off') }, t(effectiveKey)),
            h('details', { className: 'pm-privacy-info' }, h('summary', null, t(nativeKey) + ' ' + t('cloudPolicyLink').replace('↗','')), h('p', { className: 'pm-fine' }, t('cloudNativeWhere')),
            h('div', { className: 'pm-note is-warn' },
              h('p', null, t('cloudImportant')),
              h('div', { className: 'pm-note-links' },
                h('a', { className: 'pm-link', href: t('cloudPolicyUrl'), target: '_blank', rel: 'noreferrer noopener' }, t('cloudPolicyLink')),
                h('span', null, t('cloudMailLabel')),
                h('a', { className: 'pm-link', href: t('cloudMailHref') }, t('cloudMail')),
              ),
            ),
          )),
          h('div', { key: 'engine', className: 'pm-engine' + (engine.available ? '' : ' is-warn'), role: 'status' },
            h('span', { className: 'pm-engine-dot', 'aria-hidden': true }),
            h('div', { className: 'pm-engine-copy' },
              h('span', null, h('strong', null, t('engineLabel') + '：'), engineText),
              h('span', { className: 'pm-engine-note' }, t('engineNote')),
            ),
          ),
          h('section', { key: 'projects', className: 'pm-section' },
            h('div', { className: 'pm-section-head' },
              h('div', null,
                h('h2', { className: 'pm-h2' }, t('projectsTitle')),
                h('p', { className: 'pm-lead' }, t('projectsLead')),
              ),
              h('button', { type: 'button', className: 'pm-btn is-primary', onClick: () => setDialog({ mode: 'create' }) }, t('newProject')),
            ),
            renderProjects(),
          ),
        ]
      }

      return h('div', { className: 'pm-page' },
        h('style', null, CSS),
        h('header', { className: 'pm-top' },
          h('div', { className: 'pm-top-inner' },
            h('div', { className: 'pm-mark', 'aria-hidden': true }, h(BrandGlyph, { size: 21 })),
            h('div', { className: 'pm-brand' },
              h('h1', null, t('title')),
              h('p', null, t('lead')),
            ),
            h('div', { className: 'pm-top-meta' }, h(EnvironmentCheck),
              h('span', { className: 'pm-pill' }, t('savedOnDevice')),
              h('button', { type: 'button', className: 'pm-btn is-ghost is-sm', disabled: loading, onClick: () => reload(true) }, t('refresh')),
            ),
          ),
        ),
        h('div', { className: 'pm-scroll' }, h('div', { className: 'pm-wrap' }, body)),
        notice ? h('div', { className: 'pm-toast' + (notice.kind === 'error' ? ' is-error' : ''), role: notice.kind === 'error' ? 'alert' : 'status' }, notice.text) : null,
        dialog ? h(ProjectModal, {
          t, mode: dialog.mode, project: dialog.project || null, appCtx: ctx,
          onClose: () => setDialog(null), onSubmit: handleProjectSubmit,
        }) : null,
      )
    }

    function MemoryChip({ appCtx, sessionId }) {
      const ctx = appCtx
      const [, forceLocale] = useReducer(value => value + 1, 0)
      useEffect(() => ctx.locale.subscribe(() => forceLocale()), [ctx])
      const t = ctx.locale.bind(NS)
      const [scope, setScope] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      useEffect(() => {
        let cancelled = false
        setScope(null)
        setError('')
        function load() {
          apiRequest('/scope?sessionId=' + encodeURIComponent(sessionId))
            .then(res => { if (!cancelled) setScope(res.scope) })
            .catch(cause => { if (!cancelled) setError(errorText(t, cause)) })
        }
        load()
        window.addEventListener(CHANGE_EVENT, load)
        return () => { cancelled = true; window.removeEventListener(CHANGE_EVENT, load) }
      }, [sessionId])

      async function toggle() {
        if (!scope || busy || !scope.canSelect) return
        setBusy(true)
        setError('')
        try {
          const res = await requestConversationAccessChange({
            t, sessionId, mode: scope.mode, viewers: scope.viewers || 0,
          })
          if (!res) return
          setScope(res.scope)
          window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
        } catch (cause) {
          setError(errorText(t, cause))
        } finally {
          setBusy(false)
        }
      }

      if (!scope && error === '') return null
      if (!scope) {
        return h('div', { className: 'pm-chip-row' },
          h('style', null, CSS),
          h('span', { className: 'pm-chip', role: 'status', title: error }, t('chipUnavailable')),
        )
      }
      if (!scope.canSelect) {
        const unassigned = scope.workspaceId === null || scope.mode === 'unassigned'
        return h('div', { className: 'pm-chip-row' },
          h('style', null, CSS),
          h('span', {
            className: 'pm-chip', role: 'status',
            title: unassigned ? t('chipNoProjectTitle') : t('engineMissing'),
          }, unassigned ? t('chipNoProject') : t('chipEngineUnavailable')),
        )
      }

      const mode = scope.mode === 'private' || scope.mode === 'public' || scope.mode === 'restricted'
        ? scope.mode : 'unknown'
      const count = scope.viewers || 0
      const label = mode === 'private' ? t('chipPrivate')
        : mode === 'public' ? t('chipShared')
          : mode === 'restricted' ? t('chipRestricted', { count })
            : t('chipUnknown')
      const title = mode === 'private' ? t('chipIndependentTitle')
        : mode === 'public' ? t('chipSharedTitle')
          : mode === 'restricted' ? t('chipRestrictedTitle', { count })
            : t('chipUnknownTitle')
      const buttonProps = mode === 'restricted'
        ? { role: 'button' }
        : { role: 'switch', 'aria-checked': mode === 'public' }
      const chipClass = mode === 'private' ? ' is-independent'
        : mode === 'public' || mode === 'restricted' ? ' is-open' : ''
      return h('div', { className: 'pm-chip-row' },
        h('style', null, CSS),
        h('button', {
          type: 'button', ...buttonProps,
          'aria-label': label + '. ' + title,
          className: 'pm-chip' + chipClass,
          disabled: busy, title, onClick: toggle,
        },
          h(LockGlyph, { size: 13 }),
          h('span', null, busy ? t('chipSaving') : label),
        ),
        error ? h('span', { className: 'pm-chip-note', role: 'alert' }, error) : null,
      )
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      async apply(ctx) {
        registerLinks(ctx)
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh: STRINGS.zh, en: STRINGS.en }), 'project-memory: UI dictionaries')
        let Dashboard
        function PageComponent(props) {
          const [ai,toggle]=useState(false)
          return h('div',{style:{height:'100%',display:'flex',flexDirection:'column'}},
            Dashboard?h('nav',{'aria-label':'记忆视图',style:{display:'flex',alignSelf:'flex-start',gap:2,margin:'16px clamp(16px,4%,44px) 0',padding:3,borderRadius:10,background:'var(--dsw-alias-bg-layer-2)'}},
              ...['记忆与隐私','AI 记忆'].map((label,i)=>h('button',{key:i,type:'button','aria-pressed':ai===!!i,
                style:{borderRadius:8,padding:'6px 14px',fontSize:13,cursor:'pointer',fontWeight:ai===!!i?600:400,
                  color:ai===!!i?'var(--dsw-alias-label-primary)':'var(--dsw-alias-label-secondary)',
                  border:'1px solid '+(ai===!!i?'var(--dsw-alias-border-l1)':'transparent'),
                  background:ai===!!i?'var(--dsw-alias-bg-base)':'transparent'},onClick:()=>toggle(!!i)},label))):null,
            h('div',{style:{flex:1,minHeight:0}},ai&&Dashboard?h(Dashboard,props):h(ProjectMemoryPage,{appCtx:ctx})))
        }
        function PanelIcon({ size = 18 }) { return h(BrandGlyph, { size }) }
        function DockComponent({ sessionId }) { return h(MemoryChip, { appCtx: ctx, sessionId }) }
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, PageComponent))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 7, label: () => t('nav'),
        }, PanelIcon))
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'project-memory-chip', order: 20, label: () => t('nav'),
        }, DockComponent))
        try {
          if ((await apiRequest('/panel')).bundled) {
            const panel = await require.async('./client.memory.js')
            Dashboard=await panel.apply(ctx)
          }
        } catch (error) {
          console.error('[project-memory] AI memory panel unavailable', error)
        }
      },
    }
  },
})

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dash', {
    getState: () => ipcRenderer.invoke('dash:state'),
    setKnown: (id, state) => ipcRenderer.invoke('dash:known', id, state),
    getSolution: (id) => ipcRenderer.invoke('dash:solution', id),
    getLineHint: (id, code) => ipcRenderer.invoke('dash:lineHint', id, code),
    getLesson: (id) => ipcRenderer.invoke('dash:lesson', id),
    askAi: (id, code) => ipcRenderer.send('dash:askAi', id, code),
    onAiHint: (fn) => ipcRenderer.on('dash:aiHint', (event, hint) => fn(hint)),
    clearPointer: () => ipcRenderer.send('dash:clear'),
    setTheme: (theme) => ipcRenderer.send('dash:theme', theme),
    getHistory: () => ipcRenderer.invoke('dash:history'),
    onHistory: (fn) => ipcRenderer.on('dash:historyChanged', () => fn()),
    recordHint: (title, text) => ipcRenderer.send('dash:hint', title, text),
    markSolved: (id) => ipcRenderer.send('dash:solved', id),
    clearHistory: () => ipcRenderer.send('dash:clearHistory'),
    saveCode: (id, code) => ipcRenderer.send('dash:code', id, code),
    openVideo: (id) => ipcRenderer.send('dash:video', id),
    ran: (data) => ipcRenderer.send('dash:run', data),
    say: (data) => ipcRenderer.send('dash:say', data),
    onView: (fn) => ipcRenderer.on('dash:view', (event, view) => fn(view)),
    onHint: (fn) => ipcRenderer.on('dash:hint', () => fn())
})

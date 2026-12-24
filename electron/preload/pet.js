const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pet', {
    setTouchable: (state) => ipcRenderer.send('pet:touchable', state),
    ask: (text) => ipcRenderer.send('pet:ask', text),
    setTyping: (state) => ipcRenderer.send('pet:typing', state),
    openMenu: () => ipcRenderer.send('pet:menu'),
    choose: (name) => ipcRenderer.send('pet:choose', name),
    getSize: () => ipcRenderer.invoke('pet:getSize'),
    setSize: (size) => ipcRenderer.send('pet:setSize', size),
    onSize: (fn) => ipcRenderer.on('pet:size', (event, size) => fn(size)),
    onCursor: (fn) => ipcRenderer.on('pet:cursor', (event, data) => fn(data)),
    onMood: (fn) => ipcRenderer.on('pet:mood', (event, data) => fn(data))
})

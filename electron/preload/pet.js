const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pet', {
    setTouchable: (state) => ipcRenderer.send('pet:touchable', state),
    openMenu: () => ipcRenderer.send('pet:menu'),
    choose: (name) => ipcRenderer.send('pet:choose', name),
    onCursor: (fn) => ipcRenderer.on('pet:cursor', (event, data) => fn(data)),
    onMood: (fn) => ipcRenderer.on('pet:mood', (event, data) => fn(data))
})

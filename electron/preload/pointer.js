const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pointer', {
    onGo: (fn) => ipcRenderer.on('pointer:go', (event, data) => fn(data)),
    done: () => ipcRenderer.send('pointer:done')
})

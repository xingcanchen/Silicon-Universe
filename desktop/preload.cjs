'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('silicon',Object.freeze({capture:filename=>ipcRenderer.invoke('su:capture',filename)}));


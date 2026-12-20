'use strict';
const {app,BrowserWindow,ipcMain,Menu,dialog,session}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const base=app.getAppPath();
app.setName('Silicon Universe');
app.setAppUserModelId('local.silicon.universe');
if(process.env.SU_TEST_PROFILE){
 const test=path.resolve(process.env.SU_TEST_PROFILE);
 if(test.endsWith('su-test-profile'))app.setPath('userData',test);
}
app.commandLine.appendSwitch('force-color-profile','srgb');
let win;
async function create(){
 Menu.setApplicationMenu(null);
 win=new BrowserWindow({width:1600,height:960,minWidth:1120,minHeight:700,show:false,autoHideMenuBar:true,
  backgroundColor:'#000000',title:'Silicon Universe',icon:path.join(base,'assets','SiliconUniverse.ico'),
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,backgroundThrottling:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.on('ready-to-show',()=>{if(!process.env.SU_WINDOWED)win.maximize();if(process.env.SU_TEST_PROFILE)win.showInactive();else win.show()});
 win.webContents.on('before-input-event',(event,input)=>{
   if(input.type==='keyDown'&&input.key==='F11'){event.preventDefault();win.setFullScreen(!win.isFullScreen())}
 });
 await win.loadFile(path.join(base,'build','app','index.html'));
}
app.whenReady().then(async()=>{
 session.defaultSession.setPermissionRequestHandler((wc,permission,cb)=>cb(!!win&&wc===win.webContents&&permission==='fullscreen'));
 session.defaultSession.on('will-download',(_e,item)=>{
  const name=item.getFilename();
  if(!/\.(png|csv|vcd)$/i.test(name)){item.cancel();return}
  item.setSaveDialogOptions({defaultPath:path.join(app.getPath('downloads'),path.basename(name))})
 });
 ipcMain.handle('su:capture',async(event,filename)=>{
  if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error('Unrecognized window');
  const png=(await win.webContents.capturePage()).toPNG();
  const choice=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('pictures'),path.basename(String(filename))),filters:[{name:'PNG',extensions:['png']}]});
  if(choice.canceled||!choice.filePath)return null;
  await fs.writeFile(choice.filePath,png);return true
 });
 await create();
}).catch(error=>{console.error(error);app.quit()});
app.on('window-all-closed',()=>app.quit());


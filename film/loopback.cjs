// Only serve this private Studio project to local preview clients.
const http=require('node:http');
const original=http.Server.prototype.listen;
http.Server.prototype.listen=function(opts,...args){
 if(opts && typeof opts==='object' && 'port' in opts)return original.call(this,{...opts,host:'127.0.0.1'},...args);
 if(typeof opts==='number')return typeof args[0]==='string'?original.call(this,opts,'127.0.0.1',...args.slice(1)):original.call(this,opts,'127.0.0.1',...args);
 return original.call(this,opts,...args)
};


import {chromium} from 'playwright-core';

export async function launchBrowser(){
 const executablePath=process.env.PLANET_CHROMIUM;
 if(executablePath)return chromium.launch({executablePath,headless:true});
 const {default:bundled}=await import('@sparticuz/chromium');
 return chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args,headless:true});
}

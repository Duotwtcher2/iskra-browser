'use strict';
// Accept only a versioned layout on our own Pages site.
importScripts('vendor/qrcode.js');
self.onmessage = ({ data }) => {
  const clean = /^https:\/\/duotwtcher2\.github\.io\/iskra-browser\/(?:en\/)?#v1-[0-2](?:-\d{1,4}){8}$/;
  if (typeof data !== 'string' || !clean.test(data)) { self.postMessage(null); return; }
  const qr = qrcode(0,'M');
  qr.addData(data);
  qr.make();
  const keys = Array.from({length:qr.getModuleCount()}, (_,i) => i);
  self.postMessage(keys.map(y => keys.map(x => qr.isDark(y,x))));
};

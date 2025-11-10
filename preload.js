const { contextBridge } = require('electron');
const fs = require('fs');
const path = require('path');

console.log(' Preload script loaded');

const dataPath = path.join(__dirname, 'readinglist.json');

if (!fs.existsSync(dataPath)) {
  fs.writeFileSync(dataPath, JSON.stringify([], null, 2));
}

contextBridge.exposeInMainWorld('appAPI', {
  readData: () => {
    try {
      const raw = fs.readFileSync(dataPath, 'utf8');
      return JSON.parse(raw || '[]');
    } catch (err) {
      console.error('readData error:', err);
      return [];
    }
  },
  writeData: (data) => {
    try {
      fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('writeData error:', err);
      return false;
    }
  }
});

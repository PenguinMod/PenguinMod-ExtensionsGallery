// Name: Ruffle
// ID: mateostudiosruffle
// Description: Load and run .swf files directly inside PenguinMod with playback controls.
// By: mateo_studios
// License: MIT

(function(Scratch) {
  'use strict';

  class RuffleExtension {
    constructor() {
      this.player = null;
      this.overlayAdded = false;
      this.ruffleLoaded = false;
      this.rufflePromise = null;
      this.swfName = '';
      this.fileType = '';
      this.isPaused = false;
      this.currentBlobUrl = null;
      this.loadRuffle();

      // Limpia el reproductor automáticamente cuando presionan el botón rojo de Stop
      Scratch.vm.runtime.on('PROJECT_STOP_ALL', () => {
        this.removeSWF();
      });
    }

    loadRuffle() {
      if (this.rufflePromise) return this.rufflePromise;

      this.rufflePromise = new Promise((resolve, reject) => {
        if (window.RufflePlayer && typeof window.RufflePlayer.newest === 'function') {
          this.ruffleLoaded = true;
          resolve();
          return;
        }
        const base = 'https://penguinmod.com';
        window.RufflePlayer = window.RufflePlayer || {};
        window.RufflePlayer.config = {
          publicPath: base,
          allowScriptAccess: true
        };
        const script = document.createElement('script');
        script.src = base + '/ruffle.js';
        script.onload = () => {
          this.ruffleLoaded = true;
          resolve();
        };
        script.onerror = (err) => {
          console.error('Error cargando Ruffle desde PenguinMod:', err);
          reject(err);
        };
        document.head.appendChild(script);
      });

      return this.rufflePromise;
    }

    getInfo() {
      return {
        id: 'mateostudiosruffle',
        name: 'Ruffle',
        color1: '#393e79',
        blocks: [
          {
            opcode: 'whenSWFLoaded',
            blockType: Scratch.BlockType.EVENT,
            text: 'when SWF loaded',
            isEdgeActivated: false
          },
          {
            opcode: 'whenSWFPaused',
            blockType: Scratch.BlockType.EVENT,
            text: 'when SWF paused',
            isEdgeActivated: false
          },
          {
            opcode: 'whenSWFResumed',
            blockType: Scratch.BlockType.EVENT,
            text: 'when SWF resumed',
            isEdgeActivated: false
          },
          {
            opcode: 'searchSWF',
            blockType: Scratch.BlockType.COMMAND,
            text: 'search for SWF file'
          },
          {
            opcode: 'loadSWF',
            blockType: Scratch.BlockType.COMMAND,
            text: 'load SWF from URL [URL]',
            arguments: {
              URL: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: 'https://example.com'
              }
            }
          },
          {
            opcode: 'pauseSWF',
            blockType: Scratch.BlockType.COMMAND,
            text: 'pause SWF file'
          },
          {
            opcode: 'resumeSWF',
            blockType: Scratch.BlockType.COMMAND,
            text: 'resume SWF file'
          },
          {
            opcode: 'removeSWF',
            blockType: Scratch.BlockType.COMMAND,
            text: 'remove Ruffle player and screen'
          },
          {
            opcode: 'callExternal',
            blockType: Scratch.BlockType.REPORTER,
            text: 'call external function [FUNC] with args [ARGS]',
            arguments: {
              FUNC: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: 'myFunction'
              },
              ARGS: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: '[]'
              }
            }
          },
          {
            opcode: 'getSWFName',
            blockType: Scratch.BlockType.REPORTER,
            text: 'loaded SWF name'
          },
          {
            opcode: 'getFileType',
            blockType: Scratch.BlockType.REPORTER,
            text: 'file type'
          }
        ]
      };
    }

    searchSWF() {
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.swf,application/x-shockwave-flash';
        input.style.display = 'none';
        document.body.appendChild(input);

        const cleanup = () => {
          if (input.parentNode) {
            input.parentNode.removeChild(input);
          }
        };

        input.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          cleanup();
          if (!file) {
            resolve();
            return;
          }

          try {
            await this.loadRuffle();
            if (this.currentBlobUrl) {
              URL.revokeObjectURL(this.currentBlobUrl);
            }
            this.currentBlobUrl = URL.createObjectURL(file);
            await this.startPlayer(this.currentBlobUrl, file.name, '.swf');
          } catch (err) {
            console.error('Error al abrir el archivo SWF:', err);
          }
          resolve();
        });

       if (!this.player) {
        const ruffle = window.RufflePlayer.newest();
        this.player = ruffle.createPlayer();
        this.player.style.width = '100%';
        this.player.style.height = '100%';
        this.player.style.pointerEvents = 'auto';
      }
    }

    async loadSWF(args) {
      const urlStr = String(args.URL || '').trim();
      if (!urlStr) return;

      await this.loadRuffle();

      let extractedName = '';
      try {
        const url = new URL(urlStr);
        if (url.protocol === 'data:') {
          extractedName = 'local_file.swf';
        } else {
          extractedName = url.pathname.split('/').pop() || urlStr;
        }
      } catch (e) {
        const cleanUrl = urlStr.split('?')[0].split('#')[0];
        extractedName = cleanUrl.split('/').pop() || urlStr;
      }

      await this.startPlayer(urlStr, extractedName, '.swf');
    }

    async startPlayer(source, name = '', type = '.swf') {
      this.fileType = type;
      this.swfName = name;
      this.isPaused = false;

      if (!this.player) {
        const ruffle = window.RufflePlayer.newest();
        this.player = ruffle.createPlayer();
        this.player.style.width = '100%';
        this.player.style.height = '100%';
      }

      if (!this.overlayAdded) {
        Scratch.vm.runtime.renderer.addOverlay(this.player);
        this.overlayAdded = true;
      }

      const loadOptions = typeof source === 'string'
        ? { url: source, allowScriptAccess: true }
        : { ...source, allowScriptAccess: true };

      await this.player.load(loadOptions);
      this.isPaused = false;
      Scratch.vm.runtime.startHats('mateostudiosruffle_whenSWFLoaded');
    }

    pauseSWF() {
      if (this.player) {
        this.player.pause();
        if (!this.isPaused) {
          this.isPaused = true;
          Scratch.vm.runtime.startHats('mateostudiosruffle_whenSWFPaused');
        }
      }
    }

    resumeSWF() {
      if (this.player) {
        this.player.play();
        if (this.isPaused) {
          this.isPaused = false;
          Scratch.vm.runtime.startHats('mateostudiosruffle_whenSWFResumed');
        }
      }
    }

    removeSWF() {
      this.swfName = '';
      this.fileType = '';
      this.isPaused = false;
      if (this.currentBlobUrl) {
        URL.revokeObjectURL(this.currentBlobUrl);
        this.currentBlobUrl = null;
      }
      if (this.player) {
        this.player.pause();
        if (this.overlayAdded) {
          Scratch.vm.runtime.renderer.removeOverlay(this.player);
          this.overlayAdded = false;
        }
        this.player = null;
      }
    }

    callExternal(args) {
      if (!this.player) return '';
      const funcName = String(args.FUNC || '').trim();
      if (!funcName) return '';
      let parsedArgs = [];
      try {
        const raw = JSON.parse(String(args.ARGS || '[]'));
        parsedArgs = Array.isArray(raw) ? raw : [raw];
      } catch (e) {
        parsedArgs = args.ARGS ? [String(args.ARGS)] : [];
      }
      try {
        if (typeof this.player[funcName] === 'function') {
          const res = this.player[funcName](...parsedArgs);
          return res !== undefined ? String(res) : '';
        }
      } catch (e) {
        console.warn('Ruffle ExternalInterface call failed:', e);
      }
      return '';
    }

    getSWFName() {
      return this.swfName;
    }

    getFileType() {
      return this.fileType;
    }
  }

  Scratch.extensions.register(new RuffleExtension());
})(Scratch);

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
      this.swfName = '';
      this.fileType = '';
      this.isPaused = false;
      this.externalHandlers = {};
      this.loadRuffle();

      // Limpia el reproductor automáticamente cuando presionan el botón rojo de Stop
      Scratch.vm.runtime.on('PROJECT_STOP_ALL', () => {
        this.removeSWF();
      });
    }

    loadRuffle() {
      if (window.RufflePlayer) {
        this.ruffleLoaded = true;
        return;
      }
      const base = 'https://penguinmod.com';
      window.RufflePlayer ??= {};
      window.RufflePlayer.config = {
        publicPath: base,
        allowScriptAccess: true
      };
      const script = document.createElement('script');
      script.src = base + '/ruffle.js';
      script.onload = () => {
        this.ruffleLoaded = true;
      };
      document.head.appendChild(script);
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
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.swf';
      input.onchange = (e) => {
        const file = e.target.files.item(0);
        if (!file) return;

        if (!this.ruffleLoaded) {
          console.warn('Ruffle is still loading, please try again in a second.');
          return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
          this.startPlayer({ data: event.target.result }, file.name, '.swf');
        };
        reader.readAsArrayBuffer(file);
      };
      input.click();
    }

    loadSWF(args) {
      const urlStr = String(args.URL || '').trim();
      if (!urlStr) return;

      if (!this.ruffleLoaded) {
        console.warn('Ruffle is still loading, please try again in a second.');
        return;
      }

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

      this.startPlayer(urlStr, extractedName, '.swf');
    }

    startPlayer(source, name = '', type = '.swf') {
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

      this.player.load(loadOptions).then(() => {
        this.isPaused = false;
        Scratch.vm.runtime.startHats('mateostudiosruffle_whenSWFLoaded');
      });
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

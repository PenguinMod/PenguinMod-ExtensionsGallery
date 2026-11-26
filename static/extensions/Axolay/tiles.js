  // name: Tiles
  // by: Axolay

  const credits = {
    version: 1.3,
    whatsnew: `-fixed filter effects overriding old ones\n-added hovering and holding down detection`,
  }

  const style = document.createElement('style')
  style.textContent = `
    .tile {
      background-color: rgb(58, 58, 58);
      padding: 5px;
      width: 110px;
      height: fit-content;
      border-color: rgb(54, 54, 54);
      border-style: solid;
      border-width: 1px;
      margin: 5px;
      border-radius: 5px;
      display: flex;
      flex-direction: column;
      transition: .075s;
      color: white;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      user-drag: none;
    }

    .tile:hover {
      cursor: pointer;
    }

    .tilehovertoexpand {
      white-space: normal;
      display: absolute;
      }

    .tile:active {
      filter: brightness(.75);
      transition: 0s;
    }

    .thumb {
      width: 100%;
      aspect-ratio: 16/9;
      user-drag: none;
    }
    .title {
      font-size: 15px;
      color: white;
    }
    .desc {
      font-size: 10px;
    }
    #window {
      display: grid;
      grid-template-columns: repeat(auto-fill, 120px);
      align-content: start;
      align-content: flex-start;
      justify-content: flex-start;
    }

    ::-webkit-scrollbar {
      display: none;
    }
    .options {
      background-color: green;
    }
    .list {
      position: absolute;
      width: 200px;
      height: 200px;
    }
    .item {
      width: 100%;
      background-color: blue;
    }
    .titleDivider {
        font-size = '30px';
        font-weight = '50px';
        margin-left: 10px;

    }
    .searchPane {
      background-color: none;
    }

    .searchBar {
      color: black;
    }

    `
  document.body.appendChild(style);



  (function (Scratch) {
    'use strict'

        
    let clickedButtons = {}
    let hoveredButtons = {}
    let heldButtons = {}
    let mouse = {}
    let panel
    let searchBar
    let window
    let scroll = 0
    let scrolling = false
    let mouseY = 0
    let mousePos = {}
    let max = {}


    addEventListener('pointerdown', (e) => {
      clickedButtons = {}
    })

    addEventListener('pointerup', (e) => {
      heldButtons = {}
    })


    addEventListener('mousemove', (mouse) => {
      mousePos = mouse
      if(scrolling) {
        console.log(scroll + mouse.y)
        panel.scrollTop = scroll + mouseY
      }
    })

    addEventListener('mouseup', (e) => {
      scrolling = false
    })

    function detect(NAME, INTERACTION) {
        switch(INTERACTION) {
          case "clicked": if(clickedButtons[NAME]) { return clickedButtons[NAME] } break;
          case "entered": if(hoveredButtons[NAME]) { return hoveredButtons[NAME] } break;
          case "held": if(heldButtons[NAME]) { return heldButtons[NAME] } break;
          default: return ""
        }
    }

    function createSearchBar(target){
      const input = document.createElement("input")
      const pane = document.createElement("div")

      pane.className = "searchPane"
      input.className = "searchBar"
      pane.appendChild(input)
      document.getElementById('window').appendChild(pane)

      searchBar = pane

      searchBar.addEventListener("keydown", (e) => {
        if(e.key == "Enter") {
          filter(input.textContent)
        }
      })
    }

    function filter(string) {
      array.forEach(element => {
        
      });
    }

    function destroySearchBar() {
      console.log(searchBar)
      if(searchBar != null) searchBar.remove()
          console.log("poop")

    }

    class axTiles {
      getInfo() {
        return {
          id: 'tiles',
          name: 'Tiles',
          color1: '#e93a3aff',
          color2: '#bb2d2dff',
          color3: '#972222ff',
          blocks: [
            {
              opcode: 'initialise',
              blockType: Scratch.BlockType.COMMAND,
              text: 'initialize x: [X] y: [Y] width: [WIDTH] height: [HEIGHT]',
              arguments: {
                X: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '0'
                },
                Y: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '0'
                },
                WIDTH: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '100%'
                },
                HEIGHT: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '100%'
                },
              }
            },
            {
              opcode: 'addTile',
              blockType: Scratch.BlockType.COMMAND,
              text: 'add tile name: [TITLE] description: [DESC] thumbnail: [THUMB] id: [ID]',
              arguments: {
                TITLE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'Tile'
                },
                DESC: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'Descriptions are awesome'
                },
                THUMB: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'https://greedyallay.github.io/extensions/resources/dango.png'
                },
                ID: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                MENU: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '["cat", "dog"]'
                },
              }
            },
            {
              opcode: 'addTitle',
              blockType: Scratch.BlockType.COMMAND,
              text: 'add new title name: [NAME]',
              arguments: {
                NAME: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'new title'
                }
              }
            },
            {
              opcode: 'addButton',
              blockType: Scratch.BlockType.COMMAND,
              text: 'add new button id: [ID]',
              hideFromPalette: true,
              arguments: {
                ID: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                }
              }
            },
            {
              opcode: 'addLine',
              blockType: Scratch.BlockType.COMMAND,
              text: 'add new text line to id: [ID] text: [TEXT] style: [CSS]',
              arguments: {
                ID: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                TEXT: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                CSS: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'font-size: 10px'
                }
              }
            },
            {
              opcode: 'removeTile',
              blockType: Scratch.BlockType.COMMAND,
              text: 'remove tile id: [ID]',
              arguments: {
                ID: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                }
              }
            },
            {
              opcode: 'removeWindow',
              blockType: Scratch.BlockType.COMMAND,
              text: 'remove window',
            }, 
          
            {
              blockType: Scratch.BlockType.LABEL,
              text: 'Interaction'
            },

            {
              opcode: 'getClicked',
              blockType: Scratch.BlockType.HAT,
              text: 'when card [NAME] [INTERACTION]',
              arguments: {
                NAME: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                INTERACTION: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'clicked',
                  menu: "clickedHeldHover"
                }
              }
            },

            {
              opcode: 'getClicked1',
              blockType: Scratch.BlockType.BOOLEAN,
              text: 'card [NAME] [INTERACTION]?',
              arguments: {
                NAME: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                INTERACTION: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'clicked',
                  menu: "clickedHeldHover"
                }
              }
            },
            {
              opcode: 'getClicked2',
              blockType: Scratch.BlockType.REPORTER,
              text: 'get current [INTERACTION] card',
              arguments: {
                NAME: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                INTERACTION: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'clicked',
                  menu: "clickedHeldHover"
                }
              }
            },
            {
              opcode: 'getClicked3',
              blockType: Scratch.BlockType.HAT,
              text: 'when any card [INTERACTION]',
              arguments: {
                NAME: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                INTERACTION: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'clicked',
                  menu: "clickedHeldHover"
                }
              }
            },

            {
              blockType: Scratch.BlockType.LABEL,
              text: 'Styles'
            },
            {
              opcode: 'setStylePX',
              blockType: Scratch.BlockType.COMMAND,
              text: 'set [ELEMENT] [CSS] to [VALUE]px',
              arguments: {
                ELEMENT: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'elements'
                },
                VALUE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '10px'
                },
                CSS: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'csspx'
                }
              }
            },
            {
              opcode: 'setStyleColor', //the legacy one
              blockType: Scratch.BlockType.COMMAND,
              text: 'set [ELEMENT] [CSS] to [VALUE]',
              arguments: {
                ELEMENT: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'elements'
                },
                VALUE: {
                  type: Scratch.ArgumentType.COLOR,
                  defaultValue: '#b32b2b'
                },
                CSS: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'cssclr'
                }
              }
            },
            {
              opcode: 'setStyleNew',
              blockType: Scratch.BlockType.COMMAND,
              text: 'set [ELEMENT] [CSS] to [VALUE]',
              arguments: {
                ELEMENT: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '.tile'
                },
                VALUE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'value'
                },
                CSS: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'css'
                }
              }
            },
            {
              opcode: 'setEffect',
              blockType: Scratch.BlockType.COMMAND,
              text: 'apply [EFFECT] to [BACKFOREGROUND] of [ELEMENT] amount: [VALUE]',
              arguments: {
                BACKFOREGROUND: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'backforeground'
                },
                VALUE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: '10px'
                },
                EFFECT: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'effects'
                },
                ELEMENT: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'elements',
                  defaultValue: '#window'
                },
              }
            },
            {
              opcode: 'setThumb',
              blockType: Scratch.BlockType.COMMAND,
              text: 'set thumb of id: [ID] to [THUMB]',
              arguments: {
                ID: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'cat'
                },
                THUMB: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: ''
                }
              }
            },
            //{ wip, coming soon possibly
            //  blockType: Scratch.BlockType.LABEL,
            //  text: 'Search'
            //},
            //{
            //  opcode: 'setSearchBar',
            //  blockType: Scratch.BlockType.COMMAND,
            //  text: 'set search bar to [SEARCHBARMODE]',
             // arguments: {
             //   SEARCHBARMODE: {
             //     type: Scratch.ArgumentType.STRING,
             //     menu: 'searchBarModes'
             //   }
           // }
         // },
        //  {
         //     opcode: 'autoSearch',
        //      blockType: Scratch.BlockType.COMMAND,
          //    text: 'set search on type to [ENABLED]',
          //    arguments: {
          //      ENABLED: {
           //       type: Scratch.ArgumentType.STRING,
           //       menu: 'enableDisable'
         //       }
         //   }
         // }
         ,
            {
              blockType: Scratch.BlockType.LABEL,
              text: 'Miscellaneous'
            },

            {
              opcode: 'credits',
              blockType: Scratch.BlockType.REPORTER,
              text: '[CREDITS]',
              arguments: {
                CREDITS: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'creditsMenu'
                }
              }
          },
            {
              opcode: 'run',
              blockType: Scratch.BlockType.COMMAND,
              text: 'run custom js [CODE]',
              arguments: {
                CODE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'alert("ok")'
                }
              }
          },

          {
              opcode: 'setMaxHeight',
              blockType: Scratch.BlockType.COMMAND,
              text: '(dont use) set max card height: [HEIGHT] px',
              hideFromPalette: true,
              arguments: {
                WIDTH: {
                  type: Scratch.ArgumentType.NUMBER,
                  defaultValue: 'cat'
                },
                HEIGHT: {
                  type: Scratch.ArgumentType.NUMBER,
                  defaultValue: '100'
                },
              }
            },
            {
              opcode: 'setStyle',
              blockType: Scratch.BlockType.COMMAND,
              text: ' (legacy (dont use)) set [ELEMENT] [CSS] to [VALUE]',
              hideFromPalette: true,
              arguments: {
                ELEMENT: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'elements'
                },
                VALUE: {
                  type: Scratch.ArgumentType.STRING,
                  defaultValue: 'red'
                },
                CSS: {
                  type: Scratch.ArgumentType.STRING,
                  menu: 'css'
                }
              }
            },
             {
              opcode: 'debug',
              blockType: Scratch.BlockType.REPORTER,
              text: 'debug'
            },
          ],
          menus: {
            elements: {
              acceptReporters: true,
              items: ['.tile', '.title','.thumb', '.titleDivider', '.searchPane', '#window']
            },
            css: {
              acceptReporters: true,
              items: ['color', 'background-color','width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'margin', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'background-image', 'border', 'border-radius', 'padding', 'animation-duration']            
            },
            csspx: {
              acceptReporters: true,
              items: ['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'margin', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'border-width', 'border-radius', 'padding', 'font-size', 'font-weight', 'gap']            
            },
            cssclr: {
              acceptReporters: true,
              items: ['color', 'background-color', 'border-color', 'outline-color']            
            },
            creditsMenu: {
              acceptReporters: false,
              items: ['version', "what's new"]
            },
            backforeground: {
              acceptReporters: true,
              items: ['foreground', 'background']
            },
            effects: {
              acceptReporters: true,
              items: ['blur', 'brightness', 'contrast', 'grayscale', 'hue-rotate', 'invert', 'opacity', 'saturate', 'sepia']
            },
            searchBarModes: {
              acceptReporters: true,
              items: ['disabled', 'static', 'embedded']
            },
            enableDisable: {
              acceptReporters: true,
              items: ['enabled', 'disabled']
            },
            clickedHeldHover: {
              acceptReporters: true,
              items: ['clicked', 'held', 'entered']
            }
          }
        };
      }

      initialise({X, Y, WIDTH, HEIGHT}) {
        if(document.getElementById('window') == null) {
          panel = document.createElement("div")
          panel.style = `
          width: ${WIDTH};
          height: ${HEIGHT};
          background-color: #00000041;
          display: flex;
          flex-wrap: wrap;
          overflow-y: scroll;
          position: absolute;
          left: ${X}px;
          top: ${Y}px
          `
          panel.style.pointerEvents = 'auto';
          panel.id = 'window'
          Scratch.renderer.addOverlay(panel, "scale")

          //panel.addEventListener("mousedown", () => { this didnt work yet, might readd later
          //  return;
          //  scroll = panel.scrollTop
          //  scrolling = true;
          //  mouseY = mousePos.y;
          //})
        }
      }

      addTile({TITLE, DESC, THUMB, ID, MENU}) {
        const card = document.createElement('div')
        const title = document.createElement('span')
        const desc = document.createElement('span')
        const thumb = document.createElement('img')
        const options = document.createElement('div')

        if(THUMB == '') {
          thumb.src = 'https://greedyallay.github.io/extensions/resources/IMG_5205.jpg'
              } else {
          thumb.src = THUMB
        }
        thumb.id = `${ID}-thumb`


        
        desc.textContent = DESC
        title.textContent = TITLE.replace(/greedy\s*allay/gi, "Axolay"); //backwards compatibility >:3

        title.className = 'title'
        card.className = 'tile'
        desc.className = 'desc'
        thumb.className = 'thumb'

        card.id = `card${ID}`

        card.appendChild(thumb)
        card.appendChild(title)
        card.appendChild(desc)

        card.addEventListener('click', () => {
          clickedButtons[ID] = true
        })

        card.addEventListener('mouseenter', (e) => {
          hoveredButtons[ID] = true
        })
        card.addEventListener('mouseleave', (e) => {
          delete hoveredButtons[ID]
        })
        card.addEventListener('mousedown', (e) => {
          heldButtons[ID] = true
        })

        options.addEventListener('click' , () => {
          const list = document.createElement('div')
          list.className = 'list'

          for(let i = 0; i < menu.length; i++) {
            const item = document.createElement('div')
            item.textContent = menu[i]
            item.className = 'item'
            
            list.appendChild(item)
          }
          list.style.left = mouse.x-400+'px'
          list.style.top = mouse.y-200+'px'

          // list.style.left = ((mouse.x - max.ox) / max.w) + 'px';
          // list.style.top  = ((mouse.y - max.oy) / max.h) + 'px';
          console.log(mouse.x+mouse.y)
        Scratch.renderer.addOverlay(list, "scale")
        })
        document.getElementById('window').appendChild(card)
      }

      removeWindow() {
        const window = document.getElementById('window')
        if(window) {
        clickedButtons = {}
        heldButtons = {}
        hoveredButtons = {}
        window.remove()
        }

      }

      setStyleNew(args) {
        this.setStyle(args)
      }

      setStylePX(args) {
        this.setStyle(args)
      }
      setStyleColor(args) {
        this.setStyle(args)
      }

      setEffect({BACKFOREGROUND, EFFECT, VALUE, ELEMENT}) { //ugh i dont wanna do ts
        if(BACKFOREGROUND === "foreground") {
          document.querySelectorAll(ELEMENT).forEach(el => {
              el.style.filter += `${EFFECT}(${VALUE}) `
          })
        } else {
          document.querySelectorAll(ELEMENT).forEach(el => {
              el.style.backdropFilter += `${EFFECT}(${VALUE}) `
          })
        }
      }

      setStyle({ELEMENT, VALUE, CSS}) {
        document.querySelectorAll(ELEMENT).forEach(el => {
            el.style[CSS] = VALUE
        })
      }

      removeTile({ID}) {
        const element = document.getElementById(`card${ID}`)
        if(element) { element.remove() }
      }

      getClicked({NAME, INTERACTION}) {
        if(NAME !== '') { return a(NAME, INTERACTION) }
      }
      getClicked1({NAME, INTERACTION}) {
        if(NAME !== '') { return a(NAME, INTERACTION) }
      }
      getClicked2({NAME, INTERACTION}) {
        if (NAME !== '') { return a(NAME, INTERACTION) }
      }

      getClicked3({NAME, INTERACTION}) {
      if (NAME !== '') {
        switch(INTERACTION) {
          case "clicked": return Object.keys(clickedButtons).some(key => clickedButtons[key]); break
          case "entered": return Object.keys(hoveredButtons).some(key => hoveredButtons[key]); break
          case "held": return Object.keys(heldButtons).some(key => heldButtons[key]); break
          default: return ""
        }
      }
      }

      debug() {
        return [clickedButtons, heldButtons, hoveredButtons]
      }
      
      addTitle({NAME}) {
        const title = document.createElement('span')
        const hr = document.createElement('hr')
        const br = document.createElement('br')
        const container = document.createElement('div')
        title.className = 'titleDivider'
        title.textContent = NAME
        const window = document.getElementById('window')
        container.style.display = 'block'
        container.style.width = '100%'
        container.appendChild(br)
        container.appendChild(title)
        container.appendChild(hr)
        window.appendChild(container)
        
      }
      addLine({ID, TEXT, CSS}) {
        const card = document.getElementById(`card${ID}`)
        const el = document.createElement('span')
        el.textContent = TEXT
        el.style = CSS
        if(card) { card.appendChild(el) }
        
      }
      property({PROPERTY, VALUE}) {
        switch (PROPERTY) {
          case 'show everything on hover':
            if(VALUE == 'true') {
              style.textContent += '.tile:hover { cursor: pointer; filter: brightness(1.25); white-space: normal; display: absolute;}'
              alert(style)
            } else {
              style.textContent = style.textContent.replaceAll('.tile:hover', '.disabled:hover')
              alert(style)
            }
        }
      }

      setThumb({ID, THUMB}) {
        const thumb = document.getElementById(`${ID}-thumb`)
        thumb.src = THUMB
      }

      setSearchBar({SEARCHBARMODE} ) {
        if(SEARCHBARMODE == "disabled") {
          destroySearchBar()
        } else {
        switch(SEARCHBARMODE) {
          case "static": {
          destroySearchBar()
            createSearchBar(document.getElementById("window"))
          }
          case "embedded": {
          destroySearchBar()
            createSearchBar(document.getElementById("window"))
          }
        }
        }

      }

      credits({CREDITS}) {
        switch(CREDITS) {
          case 'version': {
            return credits.version
          }
          case "what's new": {
            return credits.whatsnew
          }
          case "credits": {
            return credits.list
          }
        }
        return CREDITS
      }

      run({CODE}) {
        eval(CODE)
      }
    }
    Scratch.extensions.register(new axTiles())
  })(Scratch);

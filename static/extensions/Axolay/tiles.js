  // name: Tiles
  // by: Axolay

  (function (Scratch) {
    'use strict'

    const credits = {
    version: 1.3,
    whatsnew: `-fixed filter effects overriding old ones\n-added hovering and holding down detection`,
  }

  const allowedElements = ['.tile', '.title','.thumb', '.titleDivider', '.searchPane', '#window']

  const style = document.createElement('style')
  style.textContent = `
    .axoTile {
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

    .axoTile:hover {
      cursor: pointer;
    }

    .tilehovertoexpand {
      white-space: normal;
      display: absolute;
      }

    .axoTile:active {
      filter: brightness(.75);
      transition: 0s;
    }

    .axoThumb {
      width: 100%;
      aspect-ratio: 16/9;
      user-drag: none;
    }
    .axoTitle {
      font-size: 15px;
      color: white;
    }
    .axoDesc {
      font-size: 10px;
    }
    #axoWindow {
      display: grid;
      grid-template-columns: repeat(auto-fill, 120px);
      align-content: start;
      align-content: flex-start;
      justify-content: flex-start;
    }

    #axoWindow::-webkit-scrollbar {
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
    .axoTitleDivider {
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

    const buttons = new Map()

    buttons.set("clickedButtons", {})
    buttons.set("hoveredButtons", {})
    buttons.set("heldButtons", {})
        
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
      buttons.set("clickedButtons", {})
    })

    addEventListener('pointerup', (e) => {
      buttons.set("heldButtons", {})
    })

    function detect(NAME, INTERACTION) {
        switch(INTERACTION) {
          case "clicked": if(buttons.get("clickedButtons")[NAME]) { return buttons.get("clickedButtons")[NAME] } break;
          case "entered": if(buttons.get("hoveredButtons")[NAME]) { return buttons.get("hoveredButtons")[NAME] } break;
          case "held": if(buttons.get("heldButtons")[NAME]) { return buttons.get("heldButtons")[NAME] } break;
          default: return ""
        }
    }

    function createSearchBar(target){
      const input = document.createElement("input")
      const pane = document.createElement("div")

      pane.className = "axoSearchPane"
      input.className = "axoSearchBar"
      pane.appendChild(input)
      document.getElementById('axoWindow').appendChild(pane)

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
          id: 'axoTiles',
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
              items: allowedElements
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
        if(document.getElementById('axoWindow') == null) {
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
          panel.id = 'axoWindow'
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
        thumb.id = `${ID}-axoThumb`


        
        desc.textContent = DESC
        title.textContent = TITLE.replace(/greedy\s*allay/gi, "Axolay"); //backwards compatibility >:3

        title.className = 'axoTitle'
        card.className = 'axoTile'
        desc.className = 'axoDesc'
        thumb.className = 'axoThumb'

        card.id = `axoCard${ID}`

        card.appendChild(thumb)
        card.appendChild(title)
        card.appendChild(desc)

        card.addEventListener('click', () => {
          buttons.get("clickedButtons")[ID] = true
        })

        card.addEventListener('mouseenter', (e) => {
          buttons.get("hoveredButtons")[ID] = true
        })
        card.addEventListener('mouseleave', (e) => {
          delete buttons.get("hoveredButtons")[ID]
        })
        card.addEventListener('mousedown', (e) => {
          buttons.get("heldButtons")[ID] = true
        })

        options.addEventListener('click' , () => {
          const list = document.createElement('div')
          list.className = 'axoList'

          for(let i = 0; i < menu.length; i++) {
            const item = document.createElement('div')
            item.textContent = menu[i]
            item.className = 'axoItem'
            
            list.appendChild(item)
          }
          list.style.left = mouse.x-400+'px'
          list.style.top = mouse.y-200+'px'

          // list.style.left = ((mouse.x - max.ox) / max.w) + 'px';
          // list.style.top  = ((mouse.y - max.oy) / max.h) + 'px';
          console.log(mouse.x+mouse.y)
        Scratch.renderer.addOverlay(list, "scale")
        })
        document.getElementById('axoWindow').appendChild(card)
      }

      removeWindow() {
        const window = document.getElementById('axoWindow')
        if(window) {
        buttons.set("clickedButtons", {})
        buttons.set("heldButtons", {})
        buttons.set("hoveredButtons", {})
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
        if(!allowedElements.includes(ELEMENT)) throw new Error("That is not a valid element");

        //idk what im doing here

        ELEMENT = ELEMENT[0] + "axo" + ELEMENT[1].toUpperCase() + ELEMENT.slice(2) 
        console.log(ELEMENT)
        
        document.querySelectorAll(ELEMENT).forEach(el => {
            el.style[CSS] = VALUE
        })
      }

      removeTile({ID}) {
        const element = document.getElementById(`axoCard${ID}`)
        if(element) { element.remove() }
      }

      getClicked({NAME, INTERACTION}) {
        if(NAME !== '') { return detect(NAME, INTERACTION) }
      }
      getClicked1({NAME, INTERACTION}) {
        if(NAME !== '') { return detect(NAME, INTERACTION) }
      }
      getClicked2({INTERACTION}) {
        switch(INTERACTION) {
          case "clicked": return Object.keys(buttons.get("clickedButtons"))
          case "entered": return Object.keys(buttons.get("hoveredButtons"))
          case "held": return Object.keys(buttons.get("heldButtons"))
          default: return ""
        }
      }

      getClicked3({NAME, INTERACTION}) {
      if (NAME !== '') {
        const clicked = buttons.get("clickedButtons")
        const hovered = buttons.get("hoveredButtons")
        const held = buttons.get("heldButtons")
        switch(INTERACTION) {
          case "clicked": return Object.keys(clicked).some(key => clicked[key]); break
          case "entered": return Object.keys(hovered).some(key => hovered[key]); break
          case "held": return Object.keys(held).some(key => held[key]); break
          default: return ""
        }
      }
      }

      debug() {
        return [buttons.get("clickedButtons"), buttons.get("heldButtons"), buttons.get("hoveredButtons")]
      }
      
      addTitle({NAME}) {
        const title = document.createElement('span')
        const hr = document.createElement('hr')
        const br = document.createElement('br')
        const container = document.createElement('div')
        title.className = 'axoTitleDivider'
        title.textContent = NAME
        const window = document.getElementById('axoWindow')
        container.style.display = 'block'
        container.style.width = '100%'
        container.appendChild(br)
        container.appendChild(title)
        container.appendChild(hr)
        window.appendChild(container)
        
      }
      addLine({ID, TEXT, CSS}) {
        const card = document.getElementById(`axoCard${ID}`)
        if(card) return;
        const el = document.createElement('span')
        el.textContent = TEXT
        el.style = CSS
        card.appendChild(el)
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
        const thumb = document.getElementById(`${ID}-axoThumb`)
        thumb.src = THUMB
      }

      setSearchBar({SEARCHBARMODE} ) {
        if(SEARCHBARMODE == "disabled") {
          destroySearchBar()
        } else {
        switch(SEARCHBARMODE) {
          case "static": {
          destroySearchBar()
            createSearchBar(document.getElementById("axoWindow"))
          }
          case "embedded": {
          destroySearchBar()
            createSearchBar(document.getElementById("axoWindow"))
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
        }
        return CREDITS
      }
    }
    Scratch.extensions.register(new axTiles())
  })(Scratch);

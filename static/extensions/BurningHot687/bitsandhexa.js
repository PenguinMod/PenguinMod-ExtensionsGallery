/**
Copyright (c) 2025 BurningHot687

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
**/

// Bitwise+ Extension v1.7.2

(function (Scratch) {
  "use strict";

  if (!Scratch.extensions.unsandboxed) {
    throw new Error("This extension must be used unsandboxed");
  }

  const extraFeaturesOn = Scratch.extensions.isPenguinMod;

  // Thanks to jwklong for helping me add array functionality
  let jwArray = {
    Type: class {},
    Block: {},
    Argument: {},
  };

  let extOpen = false;
  let basesArray = ["decimal", "binary", "hexadecimal", "octal"];
  const icon =
    "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjwhLS0gQ3JlYXRlZCB3aXRoIElua3NjYXBlIChodHRwOi8vd3d3Lmlua3NjYXBlLm9yZy8pIC0tPgoKPHN2ZwogICB3aWR0aD0iMTUwbW0iCiAgIGhlaWdodD0iMTUwbW0iCiAgIHZpZXdCb3g9IjAgMCAxNTAgMTUwIgogICB2ZXJzaW9uPSIxLjEiCiAgIGlkPSJzdmcxIgogICBzb2RpcG9kaTpkb2NuYW1lPSJiaXRzYW5kaGV4YS5zdmciCiAgIGlua3NjYXBlOnZlcnNpb249IjEuNC40IChkY2FmM2U3LCAyMDI2LTA1LTA1KSIKICAgeG1sbnM6aW5rc2NhcGU9Imh0dHA6Ly93d3cuaW5rc2NhcGUub3JnL25hbWVzcGFjZXMvaW5rc2NhcGUiCiAgIHhtbG5zOnNvZGlwb2RpPSJodHRwOi8vc29kaXBvZGkuc291cmNlZm9yZ2UubmV0L0RURC9zb2RpcG9kaS0wLmR0ZCIKICAgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIgogICB4bWxuczpzdmc9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8c29kaXBvZGk6bmFtZWR2aWV3CiAgICAgaWQ9Im5hbWVkdmlldzEiCiAgICAgcGFnZWNvbG9yPSIjZmZmZmZmIgogICAgIGJvcmRlcmNvbG9yPSIjMDAwMDAwIgogICAgIGJvcmRlcm9wYWNpdHk9IjAuMjUiCiAgICAgaW5rc2NhcGU6c2hvd3BhZ2VzaGFkb3c9IjIiCiAgICAgaW5rc2NhcGU6cGFnZW9wYWNpdHk9IjAuMCIKICAgICBpbmtzY2FwZTpwYWdlY2hlY2tlcmJvYXJkPSIwIgogICAgIGlua3NjYXBlOmRlc2tjb2xvcj0iI2QxZDFkMSIKICAgICBpbmtzY2FwZTpkb2N1bWVudC11bml0cz0ibW0iCiAgICAgaW5rc2NhcGU6em9vbT0iMC41NDY3NTQ1MSIKICAgICBpbmtzY2FwZTpjeD0iMTI4LjAyODIxIgogICAgIGlua3NjYXBlOmN5PSIzMzguMzYwMjYiCiAgICAgaW5rc2NhcGU6d2luZG93LXdpZHRoPSIxNDQwIgogICAgIGlua3NjYXBlOndpbmRvdy1oZWlnaHQ9Ijg0MSIKICAgICBpbmtzY2FwZTp3aW5kb3cteD0iMCIKICAgICBpbmtzY2FwZTp3aW5kb3cteT0iMzEiCiAgICAgaW5rc2NhcGU6d2luZG93LW1heGltaXplZD0iMCIKICAgICBpbmtzY2FwZTpjdXJyZW50LWxheWVyPSJzdmcxIiAvPgogIDxkZWZzCiAgICAgaWQ9ImRlZnMxIiAvPgogIDxnCiAgICAgaWQ9ImxheWVyMSI+CiAgICA8dGV4dAogICAgICAgeG1sOnNwYWNlPSJwcmVzZXJ2ZSIKICAgICAgIHN0eWxlPSJmb250LXN0eWxlOm5vcm1hbDtmb250LXZhcmlhbnQ6bm9ybWFsO2ZvbnQtd2VpZ2h0OmJvbGQ7Zm9udC1zdHJldGNoOm5vcm1hbDtmb250LXNpemU6MTA3Ljg5NXB4O2ZvbnQtZmFtaWx5OidKZXRCcmFpbnMgTW9ubyc7LWlua3NjYXBlLWZvbnQtc3BlY2lmaWNhdGlvbjonSmV0QnJhaW5zIE1vbm8sIEJvbGQnO2ZvbnQtdmFyaWFudC1saWdhdHVyZXM6bm9ybWFsO2ZvbnQtdmFyaWFudC1jYXBzOm5vcm1hbDtmb250LXZhcmlhbnQtbnVtZXJpYzpub3JtYWw7Zm9udC12YXJpYW50LWVhc3QtYXNpYW46bm9ybWFsO3dyaXRpbmctbW9kZTpsci10YjtkaXJlY3Rpb246bHRyO2ZpbGw6I2ZmZmZmZjtmaWxsLW9wYWNpdHk6MTtzdHJva2U6IzE1NDQ4ZjtzdHJva2Utd2lkdGg6Mi41O3N0cm9rZS1kYXNoYXJyYXk6bm9uZTtzdHJva2Utb3BhY2l0eToxIgogICAgICAgeD0iOC41MzY0ODM4IgogICAgICAgeT0iMTE0LjM4MTc1IgogICAgICAgaWQ9InRleHQxIj48dHNwYW4KICAgICAgICAgaWQ9InRzcGFuMSIKICAgICAgICAgc3R5bGU9ImZvbnQtc3R5bGU6bm9ybWFsO2ZvbnQtdmFyaWFudDpub3JtYWw7Zm9udC13ZWlnaHQ6Ym9sZDtmb250LXN0cmV0Y2g6bm9ybWFsO2ZvbnQtc2l6ZToxMDcuODk1cHg7Zm9udC1mYW1pbHk6J0pldEJyYWlucyBNb25vJzstaW5rc2NhcGUtZm9udC1zcGVjaWZpY2F0aW9uOidKZXRCcmFpbnMgTW9ubywgQm9sZCc7Zm9udC12YXJpYW50LWxpZ2F0dXJlczpub3JtYWw7Zm9udC12YXJpYW50LWNhcHM6bm9ybWFsO2ZvbnQtdmFyaWFudC1udW1lcmljOm5vcm1hbDtmb250LXZhcmlhbnQtZWFzdC1hc2lhbjpub3JtYWw7ZmlsbDojZmZmZmZmO2ZpbGwtb3BhY2l0eToxO3N0cm9rZS13aWR0aDoyLjU7c3Ryb2tlOiMxNTQ0OGY7c3Ryb2tlLW9wYWNpdHk6MTtzdHJva2UtZGFzaGFycmF5Om5vbmUiCiAgICAgICAgIHg9IjguNTM2NDgzOCIKICAgICAgICAgeT0iMTE0LjM4MTc1Ij4weDwvdHNwYW4+PC90ZXh0PgogIDwvZz4KPC9zdmc+Cg==";
  const iconCircle =
    "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjwhLS0gQ3JlYXRlZCB3aXRoIElua3NjYXBlIChodHRwOi8vd3d3Lmlua3NjYXBlLm9yZy8pIC0tPgoKPHN2ZwogICB3aWR0aD0iMTUwbW0iCiAgIGhlaWdodD0iMTUwbW0iCiAgIHZpZXdCb3g9IjAgMCAxNTAgMTUwIgogICB2ZXJzaW9uPSIxLjEiCiAgIGlkPSJzdmcxIgogICBzb2RpcG9kaTpkb2NuYW1lPSJiaXRzYW5kaGV4YV9jaXJjbGUuc3ZnIgogICBpbmtzY2FwZTp2ZXJzaW9uPSIxLjQuNCAoZGNhZjNlNywgMjAyNi0wNS0wNSkiCiAgIHhtbG5zOmlua3NjYXBlPSJodHRwOi8vd3d3Lmlua3NjYXBlLm9yZy9uYW1lc3BhY2VzL2lua3NjYXBlIgogICB4bWxuczpzb2RpcG9kaT0iaHR0cDovL3NvZGlwb2RpLnNvdXJjZWZvcmdlLm5ldC9EVEQvc29kaXBvZGktMC5kdGQiCiAgIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIKICAgeG1sbnM6c3ZnPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHNvZGlwb2RpOm5hbWVkdmlldwogICAgIGlkPSJuYW1lZHZpZXcxIgogICAgIHBhZ2Vjb2xvcj0iI2ZmZmZmZiIKICAgICBib3JkZXJjb2xvcj0iIzAwMDAwMCIKICAgICBib3JkZXJvcGFjaXR5PSIwLjI1IgogICAgIGlua3NjYXBlOnNob3dwYWdlc2hhZG93PSIyIgogICAgIGlua3NjYXBlOnBhZ2VvcGFjaXR5PSIwLjAiCiAgICAgaW5rc2NhcGU6cGFnZWNoZWNrZXJib2FyZD0iMCIKICAgICBpbmtzY2FwZTpkZXNrY29sb3I9IiNkMWQxZDEiCiAgICAgaW5rc2NhcGU6ZG9jdW1lbnQtdW5pdHM9Im1tIgogICAgIGlua3NjYXBlOnpvb209IjAuODk3NDE0NDIiCiAgICAgaW5rc2NhcGU6Y3g9IjIyMS43NDgxNyIKICAgICBpbmtzY2FwZTpjeT0iMzIyLjAzNjI4IgogICAgIGlua3NjYXBlOndpbmRvdy13aWR0aD0iMTQ0MCIKICAgICBpbmtzY2FwZTp3aW5kb3ctaGVpZ2h0PSI4NDEiCiAgICAgaW5rc2NhcGU6d2luZG93LXg9IjAiCiAgICAgaW5rc2NhcGU6d2luZG93LXk9IjMxIgogICAgIGlua3NjYXBlOndpbmRvdy1tYXhpbWl6ZWQ9IjAiCiAgICAgaW5rc2NhcGU6Y3VycmVudC1sYXllcj0ic3ZnMSIgLz4KICA8ZGVmcwogICAgIGlkPSJkZWZzMSIgLz4KICA8ZwogICAgIGlkPSJsYXllcjEiPgogICAgPGNpcmNsZQogICAgICAgc3R5bGU9Im1peC1ibGVuZC1tb2RlOm5vcm1hbDtmaWxsOiMxNTQ0OGY7ZmlsbC1vcGFjaXR5OjE7c3Ryb2tlOiM1MTdhYmM7c3Ryb2tlLXdpZHRoOjQ7c3Ryb2tlLWRhc2hhcnJheTpub25lO3N0cm9rZS1vcGFjaXR5OjE7cGFpbnQtb3JkZXI6bm9ybWFsIgogICAgICAgaWQ9InBhdGgxIgogICAgICAgY3g9Ijc1IgogICAgICAgY3k9Ijc1IgogICAgICAgcj0iNzUiIC8+CiAgICA8dGV4dAogICAgICAgeG1sOnNwYWNlPSJwcmVzZXJ2ZSIKICAgICAgIHN0eWxlPSJmb250LXN0eWxlOm5vcm1hbDtmb250LXZhcmlhbnQ6bm9ybWFsO2ZvbnQtd2VpZ2h0OmJvbGQ7Zm9udC1zdHJldGNoOm5vcm1hbDtmb250LXNpemU6ODQuNjExN3B4O2ZvbnQtZmFtaWx5OidKZXRCcmFpbnMgTW9ubyc7LWlua3NjYXBlLWZvbnQtc3BlY2lmaWNhdGlvbjonSmV0QnJhaW5zIE1vbm8sIEJvbGQnO2ZvbnQtdmFyaWFudC1saWdhdHVyZXM6bm9ybWFsO2ZvbnQtdmFyaWFudC1jYXBzOm5vcm1hbDtmb250LXZhcmlhbnQtbnVtZXJpYzpub3JtYWw7Zm9udC12YXJpYW50LWVhc3QtYXNpYW46bm9ybWFsO3dyaXRpbmctbW9kZTpsci10YjtkaXJlY3Rpb246bHRyO2ZpbGw6I2ZmZmZmZjtmaWxsLW9wYWNpdHk6MTtzdHJva2U6bm9uZTtzdHJva2Utd2lkdGg6MDtzdHJva2UtZGFzaGFycmF5Om5vbmUiCiAgICAgICB4PSIyMi44NzkwMjEiCiAgICAgICB5PSIxMDUuODgzMzQiCiAgICAgICBpZD0idGV4dDEiPjx0c3BhbgogICAgICAgICBpZD0idHNwYW4xIgogICAgICAgICBzdHlsZT0iZm9udC1zdHlsZTpub3JtYWw7Zm9udC12YXJpYW50Om5vcm1hbDtmb250LXdlaWdodDpib2xkO2ZvbnQtc3RyZXRjaDpub3JtYWw7Zm9udC1zaXplOjg0LjYxMTdweDtmb250LWZhbWlseTonSmV0QnJhaW5zIE1vbm8nOy1pbmtzY2FwZS1mb250LXNwZWNpZmljYXRpb246J0pldEJyYWlucyBNb25vLCBCb2xkJztmb250LXZhcmlhbnQtbGlnYXR1cmVzOm5vcm1hbDtmb250LXZhcmlhbnQtY2Fwczpub3JtYWw7Zm9udC12YXJpYW50LW51bWVyaWM6bm9ybWFsO2ZvbnQtdmFyaWFudC1lYXN0LWFzaWFuOm5vcm1hbDtmaWxsOiNmZmZmZmY7ZmlsbC1vcGFjaXR5OjE7c3Ryb2tlLXdpZHRoOjAiCiAgICAgICAgIHg9IjIyLjg3OTAyMSIKICAgICAgICAgeT0iMTA1Ljg4MzM0Ij4weDwvdHNwYW4+PC90ZXh0PgogIDwvZz4KPC9zdmc+Cg==";

  function isInCorrectFormat(inputString) {
    if (
      inputString != parseInt(inputString, 10).toString(10) &&
      !isItHexadecimal(inputString)
    ) {
      return false;
    }
    return true;
  }

  function isItHexadecimal(inputString) {
    return !/[^abcdef0123456789]/i.test(inputString);
  }

  function isItDecimal(inputString) {
    return !/[^0123456789-]/.test(inputString);
  }

  function isItBinary(inputString) {
    return !/[^01]/.test(inputString);
  }

  function isItOctal(inputString) {
    return !/[^01234567]/.test(inputString);
  }

  function testForFormat(numString, base) {
    switch (basesArray.indexOf(base)) {
      case 0:
        return isItDecimal(numString);
      case 1:
        return isItBinary(numString);
      case 2:
        return isItHexadecimal(numString);
      case 3:
        return isItOctal(numString);
    }
  }

  function binaryReformat(Value) {
    return (Value >>> 0).toString(2);
  }

  function chooseBaseValue(text) {
    return basesArray.indexOf(text) === 0
      ? 10
      : basesArray.indexOf(text) === 1
        ? 2
        : basesArray.indexOf(text) === 2
          ? 16
          : 8;
  }

  class Extension {
    constructor() {
      if (extraFeaturesOn && Scratch.vm) {
        const refreshOnJwArray = (ext) => {
          if ((ext && ext.id === "jwArray") || ext === "jwArray") {
            Scratch.vm.extensionManager.refreshBlocks(
              "burninghot687bitwisewhexa",
            );
          }
        };
        Scratch.vm.on("EXTENSION_ADDED", refreshOnJwArray);
        Scratch.vm.on("EXTENSION_REMOVED", refreshOnJwArray);
      }
    }

    getInfo() {
      const hasJwArray = Boolean(extraFeaturesOn && vm.jwArray);
      if (hasJwArray) jwArray = vm.jwArray;
      let extBlockArray = [
        {
          text: "Strings",
          blockType: Scratch.BlockType.LABEL,
          hideFromPalette: !extOpen,
        },
        {
          opcode: "charToBit",
          text: "character [NUM] of [CHAR] as [ENCODE] code",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.NUMBER,
              defaultValue: 0,
            },
            CHAR: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "f",
            },
            ENCODE: {
              type: Scratch.ArgumentType.STRING,
              menu: "ENCODING",
            },
          },
        },
        {
          opcode: "bitToChar",
          text: "number [NUM] using [ENCODE] to character",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.NUMBER,
              defaultValue: 41,
            },
            ENCODE: {
              type: Scratch.ArgumentType.STRING,
              menu: "ENCODING",
            },
          },
        },

        // =============== ARRAY BLOCKS ===============

        {
          opcode: "stringToBitArray",
          text: "[STR] to [ENCODE] array",
          hideFromPalette: !(extOpen && hasJwArray),
          arguments: {
            STR: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "foo?!",
            },
            ENCODE: {
              type: Scratch.ArgumentType.STRING,
              menu: "ENCODING",
            },
          },
          ...jwArray.Block,
        },
        {
          opcode: "bitArrayToString",
          text: "[ENCODE] array [ARRAY] to string",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !(extOpen && hasJwArray),
          arguments: {
            ARRAY: jwArray.Argument,
            ENCODE: {
              type: Scratch.ArgumentType.STRING,
              menu: "ENCODING",
            },
          },
        },
        "---",
        {
          text: "Constants",
          blockType: Scratch.BlockType.LABEL,
          hideFromPalette: !extOpen,
        },
        {
          opcode: "bitwiseConstants",
          text: "bitwise constant [CONSTANT]",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            CONSTANT: {
              type: Scratch.ArgumentType.STRING,
              menu: "CONSTANT",
            },
          },
        },
        "---",
        {
          text: "Utilities",
          blockType: Scratch.BlockType.LABEL,
          hideFromPalette: !extOpen,
        },
        {
          opcode: "getIndexOfString",
          text: "character [NUM] from right of [STR]",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.NUMBER,
            },
            STR: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "4d2",
            },
          },
        },
        {
          opcode: "castNumberType",
          text: "cast [NUM] to [TYPE]",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.NUMBER,
            },
            TYPE: {
              type: Scratch.ArgumentType.STRING,
              menu: "CAST",
            },
          },
        },
        "---",
        {
          text: "Floats and Bytes",
          blockType: Scratch.BlockType.LABEL,
          hideFromPalette: !extOpen,
        },
        {
          opcode: "convertSingleToBases",
          text: "convert f32 [NUM] to [BASE]",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.NUMBER,
              defaultValue: 6.28,
            },
            BASE: {
              type: Scratch.ArgumentType.STRING,
              menu: "BASES_NO_DEC",
            },
          },
        },
        {
          opcode: "convertBasesToSingle",
          text: "convert [NUM] in [BASE] to f32",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "f00",
            },
            BASE: {
              type: Scratch.ArgumentType.STRING,
              menu: "BASES",
            },
          },
        },
        {
          opcode: "reverseEndianness",
          text: "reverse endianness of [NUM]",
          blockType: Scratch.BlockType.REPORTER,
          hideFromPalette: !extOpen,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "37",
            },
          },
        },
      ];
      return {
        id: "burninghot687bitwisewhexa",
        name: Scratch.translate("Bitwise") + "+",
        color1: "#15448f",
        color2: "#0f1f70",
        color3: "#0a094f",
        docsURI: "https://extensions.penguinmod.com/docs/bitsandhexa",
        menuIconURI: iconCircle,
        blockIconURI: icon,
        isDynamic: true,

        blocks: [
          {
            text: "Base Conversion",
            blockType: Scratch.BlockType.LABEL,
          },
          {
            opcode: "isNumActuallyBase",
            text: "is [NUM] [BASE]?",
            blockType: Scratch.BlockType.BOOLEAN,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "1011",
              },
              BASE: {
                type: Scratch.ArgumentType.STRING,
                menu: "BASES",
              },
            },
          },
          {
            opcode: "convertBaseTypesBitW",
            text: "convert [NUM] from [FROM] to [BASE]",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            // allowDropAnywhere: true, could potentially save on blocks in minor use cases and doesn't harm otherwise?
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "4d2",
              },
              FROM: {
                type: Scratch.ArgumentType.STRING,
                menu: "BASES",
              },
              BASE: {
                type: Scratch.ArgumentType.STRING,
                menu: "BASES",
              },
            },
          },
          {
            opcode: "someBaseToDec",
            text: "[BASE] [NUM]",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "4d2",
              },
              BASE: {
                type: Scratch.ArgumentType.STRING,
                menu: "BASES_NO_DEC",
              },
            },
          },
          "---",
          {
            text: "Bitshifts",
            blockType: Scratch.BlockType.LABEL,
          },
          {
            opcode: "signedRightShiftBitz",
            text: "[NUM] >> [AMOUNT]",
            switchText: ">>",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1234,
              },
              AMOUNT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 3,
              },
            },
            switches: [
              "leftShiftBitz",
              "unsignedRightShiftBitz",
              "circularRightShiftBitz",
              "circularLeftShiftBitz",
            ],
          },
          {
            opcode: "leftShiftBitz",
            text: "[NUM] << [AMOUNT]",
            switchText: "<<",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 31,
              },
              AMOUNT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
            switches: [
              "signedRightShiftBitz",
              "unsignedRightShiftBitz",
              "circularRightShiftBitz",
              "circularLeftShiftBitz",
            ],
          },
          {
            opcode: "unsignedRightShiftBitz",
            text: "[NUM] >>> [AMOUNT]",
            switchText: ">>>",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 4069,
              },
              AMOUNT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 5,
              },
            },
            switches: [
              "signedRightShiftBitz",
              "leftShiftBitz",
              "circularRightShiftBitz",
              "circularLeftShiftBitz",
            ],
          },
          {
            opcode: "circularRightShiftBitz",
            text: "rotate [NUM] right by [AMOUNT]",
            switchText: "rotate right",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 4096,
              },
              AMOUNT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 5,
              },
            },
            switches: [
              "signedRightShiftBitz",
              "leftShiftBitz",
              "unsignedRightShiftBitz",
              "circularLeftShiftBitz",
            ],
          },
          {
            opcode: "circularLeftShiftBitz",
            text: "rotate [NUM] left by [AMOUNT]",
            switchText: "rotate left",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 4069,
              },
              AMOUNT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 5,
              },
            },
            switches: [
              "signedRightShiftBitz",
              "leftShiftBitz",
              "unsignedRightShiftBitz",
              "circularRightShiftBitz",
            ],
          },
          "---",
          {
            text: "Bitwise Logic",
            blockType: Scratch.BlockType.LABEL,
          },
          {
            opcode: "bitwiseAndOperator",
            text: "[NUM] & [NUM2]",
            switchText: "&",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseXorOperator",
              "bitwiseNotOperator",
              "bitwiseNandOperator",
              "bitwiseNorOperator",
              "bitwiseXnorOperator",
            ],
          },
          {
            opcode: "bitwiseOrOperator",
            text: "[NUM] | [NUM2]",
            switchText: "|",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseAndOperator",
              "bitwiseXorOperator",
              "bitwiseNotOperator",
              "bitwiseNandOperator",
              "bitwiseNorOperator",
              "bitwiseXnorOperator",
            ],
          },
          {
            opcode: "bitwiseXorOperator",
            text: "[NUM] ^ [NUM2]",
            switchText: "^",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseAndOperator",
              "bitwiseNotOperator",
              "bitwiseNandOperator",
              "bitwiseNorOperator",
              "bitwiseXnorOperator",
            ],
          },
          {
            opcode: "bitwiseNotOperator",
            text: "~[NUM]",
            switchText: "~",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseXorOperator",
              "bitwiseAndOperator",
              "bitwiseNandOperator",
              "bitwiseNorOperator",
              "bitwiseXnorOperator",
            ],
          },
          "---",
          {
            opcode: "bitwiseNandOperator",
            text: "~[NUM] & [NUM2]",
            switchText: "~&",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseXorOperator",
              "bitwiseNotOperator",
              "bitwiseAndOperator",
              "bitwiseNorOperator",
              "bitwiseXnorOperator",
            ],
          },
          {
            opcode: "bitwiseNorOperator",
            text: "~[NUM] | [NUM2]",
            switchText: "~|",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseXorOperator",
              "bitwiseNotOperator",
              "bitwiseNandOperator",
              "bitwiseAndOperator",
              "bitwiseXnorOperator",
            ],
          },
          {
            opcode: "bitwiseXnorOperator",
            text: "~[NUM] ^ [NUM2]",
            switchText: "~^",
            blockType: Scratch.BlockType.REPORTER,
            disableMonitor: true,
            arguments: {
              NUM: {
                type: Scratch.ArgumentType.NUMBER,
              },
              NUM2: {
                type: Scratch.ArgumentType.NUMBER,
              },
            },
            switches: [
              "bitwiseOrOperator",
              "bitwiseXorOperator",
              "bitwiseNotOperator",
              "bitwiseNandOperator",
              "bitwiseNorOperator",
              "bitwiseAndOperator",
            ],
          },
          "---",
          {
            func: "openExtraBitwise",
            text: extOpen ? "Close Extras" : "Open Extras",
            blockType: Scratch.BlockType.BUTTON,
          },
        ].concat(extBlockArray),
        menus: {
          BASES: {
            acceptReporters: false,
            items: basesArray.slice(),
          },
          ENCODING: {
            acceptReporters: false,
            items: ["UTF-16", "Unicode"],
          },
          BASES_NO_DEC: {
            acceptReporters: false,
            items: basesArray.slice(1),
          },
          CONSTANT: {
            acceptReporters: false,
            items: [
              "largest int",
              "largest uint",
              "smallest int",
              "largest positive f32",
              "smallest positive subnormal f32",
              "smallest positive normal f32",
              "NaN f32",
              "positive infinity f32",
              "largest safe positive f32",
            ],
          },
          CAST: {
            acceptReporters: false,
            items: ["i8", "u8", "i16", "u16"],
          },
        },
      };
    }

    openExtraBitwise() {
      extOpen = !extOpen;
      Scratch.vm.extensionManager.refreshBlocks("burninghot687bitwisewhexa");
    }

    isNumActuallyBase(args) {
      let computeValue = args.NUM;
      if (isInCorrectFormat(computeValue) === false) {
        return false;
      }

      return testForFormat(computeValue, args.BASE);
    }

    convertBaseTypesBitW(args) {
      let computeValue = args.NUM;
      if (isInCorrectFormat(computeValue) === false) {
        return "";
      }
      if (!testForFormat(computeValue, args.FROM)) {
        return "";
      }
      if (args.FROM === args.BASE) {
        return args.NUM;
      }

      computeValue = parseInt(computeValue, chooseBaseValue(args.FROM));
      computeValue = computeValue >> 0;

      switch (basesArray.indexOf(args.BASE)) {
        case 0:
          computeValue = computeValue.toString(10);
          break;
        case 1:
          computeValue = binaryReformat(computeValue);
          break;
        case 2:
          computeValue = parseInt(binaryReformat(computeValue), 2).toString(16);
          break;
        case 3:
          computeValue = parseInt(binaryReformat(computeValue), 2).toString(8);
          break;
        default:
          return "";
      }

      return computeValue;
    }

    getIndexOfString(args) {
      let str = args.STR;
      return str[str.length - args.NUM - 1] ?? "";
    }

    signedRightShiftBitz(args) {
      let computeValue = args.NUM;
      return computeValue >> args.AMOUNT;
    }

    leftShiftBitz(args) {
      let computeValue = args.NUM;
      return computeValue << args.AMOUNT;
    }

    unsignedRightShiftBitz(args) {
      let computeValue = args.NUM;
      return computeValue >>> args.AMOUNT;
    }

    circularRightShiftBitz(args) {
      let computeValue = args.NUM;
      const amt = ((args.AMOUNT % 32) + 32) % 32;
      return (computeValue >>> amt) | (computeValue << (32 - amt));
    }

    circularLeftShiftBitz(args) {
      let computeValue = args.NUM;
      const amt = ((args.AMOUNT % 32) + 32) % 32;
      return (computeValue << amt) | (computeValue >>> (32 - amt));
    }

    bitwiseAndOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return value1 & value2;
    }

    bitwiseOrOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return value1 | value2;
    }

    bitwiseXorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return value1 ^ value2;
    }

    bitwiseNotOperator(args) {
      let value1 = args.NUM;
      return ~value1;
    }

    bitwiseNandOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return ~(value1 & value2);
    }

    bitwiseNorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return ~(value1 | value2);
    }

    bitwiseXnorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return ~(value1 ^ value2);
    }

    someBaseToDec(args) {
      return this.convertBaseTypesBitW({
        NUM: args.NUM,
        FROM: args.BASE,
        BASE: "decimal",
      });
    }

    charToBit(args) {
      switch (args.ENCODE) {
        case "UTF-16":
          return args.CHAR.charCodeAt(args.NUM).toString();
        case "Unicode":
          return args.CHAR.codePointAt(args.NUM).toString();
      }
    }

    bitToChar(args) {
      switch (args.ENCODE) {
        case "UTF-16":
          return String.fromCharCode(parseInt(args.NUM));
        case "Unicode":
          return String.fromCodePoint(parseInt(args.NUM));
      }
    }

    stringToBitArray(args) {
      let computeValue = [];
      for (let i = 0; i < args.STR.length; i++) {
        if (args.ENCODE == "UTF-16")
          computeValue.push(args.STR.charCodeAt(i).toString());
        if (args.ENCODE == "Unicode")
          computeValue.push(args.STR.codePointAt(i).toString());
      }
      return new jwArray.Type(computeValue);
    }

    bitArrayToString(args) {
      let myArray = jwArray.Type.toArray(args.ARRAY).array;
      if (myArray.length === 0) return "";
      let computeValue = "";
      for (let i = 0; i < myArray.length; i++) {
        let charValue = parseInt(myArray[i]);
        computeValue = computeValue.concat(
          args.ENCODE === "UTF-16"
            ? String.fromCharCode(charValue)
            : String.fromCodePoint(charValue),
        );
      }
      return computeValue;
    }

    reverseEndianness(args) {
      const view = new DataView(new ArrayBuffer(4));
      view.setInt32(0, parseInt(args.NUM), true);
      return view.getInt32(0, false);
    }

    convertSingleToBases(args) {
      // https://stackoverflow.com/questions/25942516/double-to-byte-array-conversion-in-javascript is where I found this solution
      // If I don't keep snoozing this Copilot I get jumpscared by it being smarter and faster than me 0_0'
      let computeValue = parseFloat(args.NUM);
      let buffer = new ArrayBuffer(4);
      let intArray = new Int32Array(buffer);
      let floatArray = new Float32Array(buffer);
      floatArray[0] = computeValue;

      let binaryString = "";
      for (let i = floatArray.byteLength; i > 0; i--) {
        let byte = (intArray[0] >> ((i - 1) * 8)) & 0xff;
        binaryString += byte
          .toString(chooseBaseValue(args.BASE))
          .padStart(
            basesArray.indexOf(args.BASE) == 1
              ? 8
              : basesArray.indexOf(args.BASE) == 2
                ? 2
                : 3,
            "0",
          );
      }

      return binaryString;
    }

    convertBasesToSingle(args) {
      if (!testForFormat(args.NUM, args.BASE)) {
        return "";
      }
      let computeValue = parseInt(args.NUM, chooseBaseValue(args.BASE));
      if ((computeValue >>> 0).toString(2).length > 32) return "";
      let myDataView = new DataView(new ArrayBuffer(4));
      myDataView.setInt32(0, computeValue, false);
      return myDataView.getFloat32(0, false);
    }

    bitwiseConstants(args) {
      switch (args.CONSTANT) {
        case "largest int":
          return (Math.pow(2, 31) - 1) >> 0;
        case "largest uint":
          return (Math.pow(2, 32) - 1) >>> 0;
        case "smallest int":
          return -Math.pow(2, 31) >> 0;
        case "largest positive f32":
          return 3.4028235e38;
        case "smallest positive subnormal f32":
          return 1.4012985e-45;
        case "smallest positive normal f32":
          return 1.1754944e-38;
        case "NaN f32":
          return Number.NaN;
        case "positive infinity f32":
          return Number.POSITIVE_INFINITY;
        case "largest safe positive f32":
          return Math.pow(2, 24);
        // Complete later as I am now realizing f32 isn't exactly everywhere here
        // I am worried about how everything I have reads f32, and whether I can represent them in f64 lol
      }
    }

    castNumberType(args) {
      const num = args.NUM;
      switch (args.TYPE) {
        case "i8":
          return new Int8Array([num])[0];
        case "u8":
          return new Uint8Array([num])[0];
        case "i16":
          return new Int16Array([num])[0];
        case "u16":
          return new Uint16Array([num])[0];
      }
    }
  }
  Scratch.extensions.register(new Extension());
})(Scratch);

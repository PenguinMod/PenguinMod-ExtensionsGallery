/**
Copyright (c) 2025 BurningHot687

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
**/

// Bitwise+ Extension v1.6.1

(function (Scratch) {
  "use strict";

  if (!Scratch.extensions.unsandboxed) {
    throw new Error("This extension must be used unsandboxed");
  }

  const extraFeaturesOn = Scratch.extensions.isPenguinMod;

  // yo thanks PackGod, or jwlong or whatever you like to call yourself
  let jwArray = {
    Type: class {},
    Block: {},
    Argument: {},
  };

  let fullLength = true;
  let selLengthIsFull = true;
  let extOpen = false;
  let basesArray = ["decimal", "binary", "hexadecimal", "octal"];
  const icon =
    "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjwhLS0gQ3JlYXRlZCB3aXRoIElua3NjYXBlIChodHRwOi8vd3d3Lmlua3NjYXBlLm9yZy8pIC0tPgoKPHN2ZwogICB3aWR0aD0iMTUwbW0iCiAgIGhlaWdodD0iMTUwbW0iCiAgIHZpZXdCb3g9IjAgMCAxNTAgMTUwIgogICB2ZXJzaW9uPSIxLjEiCiAgIGlkPSJzdmcxIgogICB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciCiAgIHhtbG5zOnN2Zz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgogIDxkZWZzCiAgICAgaWQ9ImRlZnMxIiAvPgogIDxnCiAgICAgaWQ9ImxheWVyMSI+CiAgICA8cmVjdAogICAgICAgc3R5bGU9ImZpbGw6IzE1NDQ4ZjtmaWxsLW9wYWNpdHk6MTtzdHJva2U6bm9uZTtzdHJva2Utd2lkdGg6MDtzdHJva2UtZGFzaGFycmF5Om5vbmUiCiAgICAgICBpZD0icmVjdDEiCiAgICAgICB3aWR0aD0iMTUwIgogICAgICAgaGVpZ2h0PSIxNTAiCiAgICAgICB4PSIwIgogICAgICAgeT0iMCIgLz4KICAgIDx0ZXh0CiAgICAgICB4bWw6c3BhY2U9InByZXNlcnZlIgogICAgICAgc3R5bGU9ImZvbnQtc3R5bGU6bm9ybWFsO2ZvbnQtdmFyaWFudDpub3JtYWw7Zm9udC13ZWlnaHQ6Ym9sZDtmb250LXN0cmV0Y2g6bm9ybWFsO2ZvbnQtc2l6ZToxMDcuODk1cHg7Zm9udC1mYW1pbHk6J0pldEJyYWlucyBNb25vJzstaW5rc2NhcGUtZm9udC1zcGVjaWZpY2F0aW9uOidKZXRCcmFpbnMgTW9ubywgQm9sZCc7Zm9udC12YXJpYW50LWxpZ2F0dXJlczpub3JtYWw7Zm9udC12YXJpYW50LWNhcHM6bm9ybWFsO2ZvbnQtdmFyaWFudC1udW1lcmljOm5vcm1hbDtmb250LXZhcmlhbnQtZWFzdC1hc2lhbjpub3JtYWw7d3JpdGluZy1tb2RlOmxyLXRiO2RpcmVjdGlvbjpsdHI7ZmlsbDojZmZmZmZmO2ZpbGwtb3BhY2l0eToxO3N0cm9rZTpub25lO3N0cm9rZS13aWR0aDowO3N0cm9rZS1kYXNoYXJyYXk6bm9uZSIKICAgICAgIHg9IjguNTM2NDgzOCIKICAgICAgIHk9IjExNC4zODE3NSIKICAgICAgIGlkPSJ0ZXh0MSI+PHRzcGFuCiAgICAgICAgIGlkPSJ0c3BhbjEiCiAgICAgICAgIHN0eWxlPSJmb250LXN0eWxlOm5vcm1hbDtmb250LXZhcmlhbnQ6bm9ybWFsO2ZvbnQtd2VpZ2h0OmJvbGQ7Zm9udC1zdHJldGNoOm5vcm1hbDtmb250LXNpemU6MTA3Ljg5NXB4O2ZvbnQtZmFtaWx5OidKZXRCcmFpbnMgTW9ubyc7LWlua3NjYXBlLWZvbnQtc3BlY2lmaWNhdGlvbjonSmV0QnJhaW5zIE1vbm8sIEJvbGQnO2ZvbnQtdmFyaWFudC1saWdhdHVyZXM6bm9ybWFsO2ZvbnQtdmFyaWFudC1jYXBzOm5vcm1hbDtmb250LXZhcmlhbnQtbnVtZXJpYzpub3JtYWw7Zm9udC12YXJpYW50LWVhc3QtYXNpYW46bm9ybWFsO2ZpbGw6I2ZmZmZmZjtmaWxsLW9wYWNpdHk6MTtzdHJva2Utd2lkdGg6MCIKICAgICAgICAgeD0iOC41MzY0ODM4IgogICAgICAgICB5PSIxMTQuMzgxNzUiPjB4PC90c3Bhbj48L3RleHQ+CiAgPC9nPgo8L3N2Zz4K";
  const iconCircle =
    "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjwhLS0gQ3JlYXRlZCB3aXRoIElua3NjYXBlIChodHRwOi8vd3d3Lmlua3NjYXBlLm9yZy8pIC0tPgoKPHN2ZwogICB3aWR0aD0iMTUwbW0iCiAgIGhlaWdodD0iMTUwbW0iCiAgIHZpZXdCb3g9IjAgMCAxNTAgMTUwIgogICB2ZXJzaW9uPSIxLjEiCiAgIGlkPSJzdmcxIgogICB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciCiAgIHhtbG5zOnN2Zz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgogIDxkZWZzCiAgICAgaWQ9ImRlZnMxIiAvPgogIDxnCiAgICAgaWQ9ImxheWVyMSI+CiAgICA8Y2lyY2xlCiAgICAgICBzdHlsZT0iZmlsbDojMTU0NDhmO2ZpbGwtb3BhY2l0eToxO3N0cm9rZTpub25lO3N0cm9rZS13aWR0aDowO3N0cm9rZS1kYXNoYXJyYXk6bm9uZSIKICAgICAgIGlkPSJwYXRoMSIKICAgICAgIGN4PSI3NSIKICAgICAgIGN5PSI3NSIKICAgICAgIHI9Ijc1IiAvPgogICAgPHRleHQKICAgICAgIHhtbDpzcGFjZT0icHJlc2VydmUiCiAgICAgICBzdHlsZT0iZm9udC1zdHlsZTpub3JtYWw7Zm9udC12YXJpYW50Om5vcm1hbDtmb250LXdlaWdodDpib2xkO2ZvbnQtc3RyZXRjaDpub3JtYWw7Zm9udC1zaXplOjg0LjYxMTdweDtmb250LWZhbWlseTonSmV0QnJhaW5zIE1vbm8nOy1pbmtzY2FwZS1mb250LXNwZWNpZmljYXRpb246J0pldEJyYWlucyBNb25vLCBCb2xkJztmb250LXZhcmlhbnQtbGlnYXR1cmVzOm5vcm1hbDtmb250LXZhcmlhbnQtY2Fwczpub3JtYWw7Zm9udC12YXJpYW50LW51bWVyaWM6bm9ybWFsO2ZvbnQtdmFyaWFudC1lYXN0LWFzaWFuOm5vcm1hbDt3cml0aW5nLW1vZGU6bHItdGI7ZGlyZWN0aW9uOmx0cjtmaWxsOiNmZmZmZmY7ZmlsbC1vcGFjaXR5OjE7c3Ryb2tlOm5vbmU7c3Ryb2tlLXdpZHRoOjA7c3Ryb2tlLWRhc2hhcnJheTpub25lIgogICAgICAgeD0iMjIuODc5MDIxIgogICAgICAgeT0iMTA1Ljg4MzM0IgogICAgICAgaWQ9InRleHQxIj48dHNwYW4KICAgICAgICAgaWQ9InRzcGFuMSIKICAgICAgICAgc3R5bGU9ImZvbnQtc3R5bGU6bm9ybWFsO2ZvbnQtdmFyaWFudDpub3JtYWw7Zm9udC13ZWlnaHQ6Ym9sZDtmb250LXN0cmV0Y2g6bm9ybWFsO2ZvbnQtc2l6ZTo4NC42MTE3cHg7Zm9udC1mYW1pbHk6J0pldEJyYWlucyBNb25vJzstaW5rc2NhcGUtZm9udC1zcGVjaWZpY2F0aW9uOidKZXRCcmFpbnMgTW9ubywgQm9sZCc7Zm9udC12YXJpYW50LWxpZ2F0dXJlczpub3JtYWw7Zm9udC12YXJpYW50LWNhcHM6bm9ybWFsO2ZvbnQtdmFyaWFudC1udW1lcmljOm5vcm1hbDtmb250LXZhcmlhbnQtZWFzdC1hc2lhbjpub3JtYWw7ZmlsbDojZmZmZmZmO2ZpbGwtb3BhY2l0eToxO3N0cm9rZS13aWR0aDowIgogICAgICAgICB4PSIyMi44NzkwMjEiCiAgICAgICAgIHk9IjEwNS44ODMzNCI+MHg8L3RzcGFuPjwvdGV4dD4KICA8L2c+Cjwvc3ZnPgo=";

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

  function binaryReformat(Value, neg = true) {
    let computedValue = (Value >>> 0).toString(2);
    let newValue = 0;
    for (let i = 0; i < computedValue.length; i++) {
      if (computedValue[i] == "0") break;
      newValue++;
    }
    newValue--;
    if (!fullLength) {
      if (neg) computedValue = computedValue.slice(newValue);
      if (!neg) computedValue = "0" + computedValue;
    }
    return computedValue;
  }

  function binaryToDecimal(computedValue) {
    let newerValue = 0;
    for (let i = computedValue.length; i > 0; i--) {
      newerValue +=
        parseInt(computedValue[i - 1]) *
        Math.pow(2, computedValue.length - i) *
        (i === 1 ? -1 : 1);
    }
    return newerValue;
  }

  function binaryStupidity(value) {
    return fullLength
      ? value
      : binaryToDecimal(
          binaryReformat(value, binaryToDecimal(value.toString(2)) < 0),
        );
  }

  function leadingZeroez(computeValue) {
    let returnValue = "";
    for (let i = 0; i < computeValue.length; i++) {
      if (computeValue[i] != "0") break;
      returnValue = returnValue.concat("0");
    }
    return returnValue;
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
            Scratch.vm.runtime.requestToolboxExtensionsUpdate();
          }
        };
        Scratch.vm.on("EXTENSION_ADDED", refreshOnJwArray);
        Scratch.vm.on("EXTENSION_REMOVED", refreshOnJwArray);
      }
    }

    getInfo() {
      const hasJwArray = Boolean(extraFeaturesOn && vm.jwArray);
      if (hasJwArray) jwArray = vm.jwArray;
      const extBlockArray = [
        {
          text: "Strings",
          blockType: Scratch.BlockType.LABEL,
        },
        {
          opcode: "charToBit",
          text: "character [NUM] of [CHAR] as [ENCODE] code",
          blockType: Scratch.BlockType.REPORTER,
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
        ...(hasJwArray
          ? [
              {
                opcode: "stringToBitArray",
                text: "[STR] to [ENCODE] array",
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
            ]
          : []),
        ...(hasJwArray
          ? [
              {
                opcode: "bitArrayToString",
                text: "[ENCODE] array [ARRAY] to string",
                blockType: Scratch.BlockType.REPORTER,
                arguments: {
                  ARRAY: jwArray.Argument,
                  ENCODE: {
                    type: Scratch.ArgumentType.STRING,
                    menu: "ENCODING",
                  },
                },
              },
            ]
          : []),
        "---",
        {
          text: "Constants",
          blockType: Scratch.BlockType.LABEL,
        },
        {
          opcode: "bitwiseConstants",
          text: "bitwise constant [CONSTANT]",
          blockType: Scratch.BlockType.REPORTER,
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
        },
        {
          opcode: "getIndexOfString",
          text: "character [NUM] from right of [STR]",
          blockType: Scratch.BlockType.REPORTER,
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
        "---",
        {
          text: "Floats and Bytes",
          blockType: Scratch.BlockType.LABEL,
        },
        {
          opcode: "convertSingleToBases",
          text: "f32 [NUM] to [BASE]",
          blockType: Scratch.BlockType.REPORTER,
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
          text: "[NUM] in [BASE] to f32",
          blockType: Scratch.BlockType.REPORTER,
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
          opcode: "convertToLittleEndian",
          text: "reverse endianness of [NUM]",
          tooltip:
            "This just basically reverses the byte order. Doesn't support dynamic length.",
          blockType: Scratch.BlockType.REPORTER,
          disableMonitor: true,
          arguments: {
            NUM: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "37",
            },
          },
        },
        "---",
        {
          text: "Configuration Settings ⚠",
          blockType: Scratch.BlockType.LABEL,
        },
        {
          text: "Likely to not work as intended!",
          blockType: Scratch.BlockType.LABEL,
        },
        {
          opcode: "binaryLengthSetter",
          text: "use a [LENGTH] length for binary",
          blockType: Scratch.BlockType.COMMAND,
          arguments: {
            LENGTH: {
              type: Scratch.ArgumentType.STRING,
              menu: "LENGTHS",
            },
          },
        },
        {
          opcode: "binaryLengthGetter",
          text: "using [LENGTH] length?",
          blockType: Scratch.BlockType.BOOLEAN,
          label: selLengthIsFull
            ? "using static length"
            : "using dynamic length",
          disableMonitor: true, // NEED TO FIX SOMEDAY
          arguments: {
            LENGTH: {
              type: Scratch.ArgumentType.STRING,
              menu: "LENGTHS",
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
        menuIconURI: iconCircle,
        blockIconURI: icon,
        isDynamic: true,

        blocks: [
          {
            opcode: "bitwiseDocumentationButton",
            text: "Open Documentation",
            blockType: Scratch.BlockType.BUTTON,
          },
          "---",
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
        ].concat(extOpen ? extBlockArray : []),
        menus: {
          BASES: {
            acceptReporters: false,
            items: basesArray.slice(),
          },
          LENGTHS: {
            acceptReporters: false,
            items: ["static", "dynamic"],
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
              "smallest positive f32",
              "NaN f32",
              "positive infinity f32",
              "largest safe positive f32",
            ],
          },
        },
      };
    }

    openExtraBitwise() {
      extOpen = !extOpen;
      Scratch.vm.runtime.requestToolboxExtensionsUpdate();
    }

    bitwiseDocumentationButton() {
      window.open("https://extensions.penguinmod.com/docs/bitsandhexa");
    }

    binaryLengthGetter(args) {
      // Still need to fix monitors here lol
      switch (args.LENGTH) {
        case "static":
          selLengthIsFull = true;
          return fullLength;
        case "dynamic":
          selLengthIsFull = false;
          return !fullLength;
      }
      // Scratch.vm.runtime.requestToolboxExtensionsUpdate();
    }

    binaryLengthSetter(args) {
      switch (args.LENGTH) {
        case "static":
          fullLength = true;
          break;
        case "dynamic":
          fullLength = false;
          break;
      }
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

      if (fullLength) {
        computeValue = parseInt(computeValue, chooseBaseValue(args.FROM));
      } else {
        switch (basesArray.indexOf(args.FROM)) {
          case 0:
            computeValue = parseInt(computeValue);
            break;
          case 1:
            computeValue = binaryToDecimal(computeValue);
            break;
          case 2:
            computeValue = binaryToDecimal(
              leadingZeroez(computeValue) +
                (parseInt(computeValue, 16) >>> 0).toString(2),
            );
            break;
          case 3:
            computeValue = binaryToDecimal(
              leadingZeroez(computeValue) +
                (parseInt(computeValue, 8) >>> 0).toString(2),
            );
            break;
        }
      }
      if (fullLength) computeValue = computeValue >> 0;

      let negative = computeValue < 0;
      switch (basesArray.indexOf(args.BASE)) {
        case 0:
          computeValue = computeValue.toString(10);
          break;
        case 1:
          computeValue = binaryReformat(computeValue, computeValue < 0);
          break;
        case 2:
          computeValue = parseInt(
            binaryReformat(computeValue, negative),
            2,
          ).toString(16);
          if (!fullLength && !negative) computeValue = "0" + computeValue;
          break;
        case 3:
          computeValue = parseInt(
            binaryReformat(computeValue, negative),
            2,
          ).toString(8);
          if (!fullLength && !negative) computeValue = "0" + computeValue;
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
      if (fullLength) {
        return computeValue >> args.AMOUNT;
      }

      computeValue =
        leadingZeroez(computeValue) + (computeValue >> args.AMOUNT).toString(2);
      let signBit = computeValue[0];
      return binaryToDecimal(signBit.repeat(args.AMOUNT) + computeValue);
    }

    leftShiftBitz(args) {
      let computeValue = args.NUM;
      if (fullLength) return computeValue << args.AMOUNT;

      return binaryToDecimal(
        leadingZeroez(computeValue) + (computeValue << args.AMOUNT).toString(2),
      );
    }

    unsignedRightShiftBitz(args) {
      let computeValue = args.NUM;
      return binaryStupidity(computeValue >>> args.AMOUNT);
    }

    circularRightShiftBitz(args) {
      let computeValue = args.NUM;
      const amt = ((args.AMOUNT % 32) + 32) % 32;
      return binaryStupidity(
        (computeValue >>> amt) |
          (computeValue <<
            (fullLength
              ? 32 - amt
              : binaryReformat(computeValue).length - amt)),
      );
    }

    circularLeftShiftBitz(args) {
      let computeValue = args.NUM;
      const amt = ((args.AMOUNT % 32) + 32) % 32;
      return binaryStupidity(
        (computeValue << amt) |
          (computeValue >>>
            (fullLength
              ? 32 - amt
              : binaryReformat(computeValue).length - amt)),
      );
    }

    bitwiseAndOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(value1 & value2);
    }

    bitwiseOrOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(value1 | value2);
    }

    bitwiseXorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(value1 ^ value2);
    }

    bitwiseNotOperator(args) {
      let value1 = args.NUM;
      return binaryStupidity(~value1);
    }

    bitwiseNandOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(~(value1 & value2));
    }

    bitwiseNorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(~(value1 | value2));
    }

    bitwiseXnorOperator(args) {
      let value1 = args.NUM;
      let value2 = args.NUM2;
      return binaryStupidity(~(value1 ^ value2));
    }

    someBaseToDec(args) {
      return this.convertBaseTypesBitW({
        NUM: args.NUM,
        FROM: args.BASE,
        BASE: "decimal",
      });
    }

    charToBit(args) {
      if (args.ENCODE == "UTF-16")
        return args.CHAR.charCodeAt(args.NUM).toString();
      if (args.ENCODE == "Unicode")
        return args.CHAR.codePointAt(args.NUM).toString();
    }

    bitToChar(args) {
      if (args.ENCODE == "UTF-16")
        return String.fromCharCode(parseInt(args.NUM));
      if (args.ENCODE == "Unicode")
        return String.fromCodePoint(parseInt(args.NUM));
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

    convertToLittleEndian(args) {
      let computeValue = parseInt(args.NUM);
      computeValue = new Int32Array([computeValue]);
      computeValue.reverse();
      const myDataView = new DataView(computeValue.buffer);
      return myDataView.getInt32(0, false);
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
        case "smallest positive f32":
          return 1.4012985e-45;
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
  }
  Scratch.extensions.register(new Extension());
})(Scratch);

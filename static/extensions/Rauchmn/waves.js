// Name: Waves
// ID: waves
// Description: Play with sine, cosine, and cosecant waves!
// By: Rauchmn <https://github.com/Rauchmn/>
// License: LGPL-2.0
// Scratch uses degrees, while JavaScript uses radians.
class waves {
  getInfo() {
    return {
      id: 'waves',
      name: 'Waves',
      color1: '#59c059',
      blocks: [
        {
          blockType: Scratch.BlockType.LABEL,
          text: 'This extension uses milliseconds for waves!'
        }
        {
          opcode: 'sine',
          blockType: Scratch.BlockType.REPORTER,
          text: 'sine wave speed: [a]',
          arguments: {
              a: {
                  type: Scratch.ArgumentType.NUMBER,
                  defaultValue: 0.001
              }
          }
        },
        {
          opcode: 'cosine',
          blockType: Scratch.BlockType.REPORTER,
          text: 'cosine wave speed: [a]',
          arguments: {
              a: {
                  type: Scratch.ArgumentType.NUMBER,
                  defaultValue: 0.001
              }
          }
        },
        {
          opcode: 'cosecant',
          blockType: Scratch.BlockType.REPORTER,
          text: 'cosecant wave speed: [a]',
          arguments: {
              a: {
                  type: Scratch.ArgumentType.NUMBER,
                  defaultValue: 0.001
              }
          }
        }
      ]
    };
  }

  sine(args) {
      return Math.sin(Date.now() * args.a);
  } cosine(args) {
      return Math.cos(Date.now() * args.a);
  } cosecant(args) {
      return 1 / Math.sin(Date.now() * args.a);
  }
}

Scratch.extensions.register(new waves());

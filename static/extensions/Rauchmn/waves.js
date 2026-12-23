// Name: Waves
// ID: waves
// Description: Add sine, cosine, and cosecant waves!
// By: Rauchmn <https://github.com/Rauchmn/>
// License: LGPL-2.0
class Waves {
  getInfo() {
    return {
      id: 'waves',
      name: 'Waves',
      color1: '#59c059',
      blocks: [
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

Scratch.extensions.register(new Waves());

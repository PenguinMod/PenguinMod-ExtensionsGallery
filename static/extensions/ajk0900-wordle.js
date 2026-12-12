/*
 * Wordle Extension
 * Copyright (c) 2026 ajk0900
 * SPDX-License-Identifier: MIT
 */

(function (Scratch) {
    "use strict";

    class Extension {
        getInfo() {
            return {
                id: "ajk0900wordle",
                name: "Wordle",
                color1: "#6aaa64",
                blocks: [
                    {
                        opcode: "guess",
                        blockType: Scratch.BlockType.REPORTER,
                        text: "guess [guess] with answer [answer]",
                        arguments: {
                            guess: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "crane"
                            },
                            answer: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "plant"
                            }
                        }
                    },
                    {
                        opcode: "guessItem",
                        blockType: Scratch.BlockType.REPORTER,
                        text: "guess item [index] with guess [guess] and with answer [answer]",
                        arguments: {
                            index: {
                                type: Scratch.ArgumentType.NUMBER,
                                defaultValue: 3
                            },
                            guess: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "crane"
                            },
                            answer: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "plant"
                            }
                        }
                    },
                    {
                        opcode: "isValid",
                        blockType: Scratch.BlockType.BOOLEAN,
                        text: "guess [guess] is valid for answer [answer] ?",
                        arguments: {
                            guess: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "crane"
                            },
                            answer: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "plant"
                            }
                        }
                    },
                    {
                        opcode: "solves",
                        blockType: Scratch.BlockType.BOOLEAN,
                        text: "guess [guess] solves [answer] ?",
                        arguments: {
                            guess: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "crane"
                            },
                            answer: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "plant"
                            }
                        }
                    },
                    {
                        opcode: "filterGuesses",
                        blockType: Scratch.BlockType.REPORTER,
                        text: "filter guesses [words] with answer [answer] and result [result]",
                        arguments: {
                            words: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "plant, bland, grape, crate"
                            },
                            answer: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "crane"
                            },
                            result: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: "XXGGX"
                            }
                        }
                    }
                ]
            };
        }

        guess(args) {
            const guess = Scratch.Cast.toString(args.guess);
            const answer = Scratch.Cast.toString(args.answer);

            if (guess.length !== answer.length || guess.length === 0) {
                return "INVALID";
            }

            const result = Array(guess.length).fill("X");
            const remaining = answer.split("");

            // Check correctly positioned letters
            for (let i = 0; i < guess.length; i++) {
                if (guess[i] === answer[i]) {
                    result[i] = "G";
                    remaining[i] = null;
                }
            }

            // Check incorrectly positioned letters
            for (let i = 0; i < guess.length; i++) {
                if (result[i] === "G") continue;

                const index = remaining.indexOf(guess[i]);

                if (index !== -1) {
                    result[i] = "Y";
                    remaining[index] = null;
                }
            }

            return result.join("");
        }

        guessItem(args) {
            const result = this.guess(args);
            const index = Scratch.Cast.toNumber(args.index);

            return result.substring(index - 1, index);
        }

        isValid(args) {
            const guess = Scratch.Cast.toString(args.guess);
            const answer = Scratch.Cast.toString(args.answer);

            return guess.length > 0 && guess.length === answer.length;
        }

        solves(args) {
            const guess = Scratch.Cast.toString(args.guess);
            const answer = Scratch.Cast.toString(args.answer);

            return guess.length > 0 && guess === answer;
        }

        filterGuesses(args) {
            const words = Scratch.Cast.toString(args.words).split(", ");
            const answer = Scratch.Cast.toString(args.answer);
            const result = Scratch.Cast.toString(args.result);

            const candidates = [];

            for (const candidate of words) {
                const score = this.guess({
                    guess: answer,
                    answer: candidate
                });

                if (score === result) {
                    candidates.push(candidate);
                }
            }

            return candidates.join(", ");
        }
    }

    Scratch.extensions.register(new Extension());
})(Scratch);

/*
 * Wordle Extension
 * Copyright (c) 2026 ajk0900
 * SPDX-License-Identifier: MIT

   Copyright 2026 ajk0900

   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

 * Created with ExtForge
*/

(async function(Scratch) {
    const variables = {};

    const ExtForge = {
        Broadcasts: new function() {
            this.raw_ = {};
            this.register = (name, blocks) => {
                this.raw_[name] = blocks;
            };

            this.execute = async (name) => {
                if (this.raw_[name]) {
                    await this.raw_[name]();
                };
            };
        },

        Variables: new function() {
            this.raw_ = {};
            this.set = (name, value) => {
                this.raw_[name] = value;
            };

            this.get = (name) => {
                return this.raw_[name] ?? null;
            }
        },

        Vector: class {
            constructor(x, y) {
                this.x = x;
                this.y = y;
            }

            static from(v) {
                if (v instanceof ExtForge.Vector) return v
                if (v instanceof Array) return new ExtForge.Vector(Number(v[0]), Number(v[1]))
                if (v instanceof Object) return new ExtForge.Vector(Number(v.x), Number(v.y))
                return new ExtForge.Vector()
            }

            add(v) {
                return new Vector(this.x + v.x, this.y + v.y);
            }

            set(x, y) {
                return new Vector(x ?? this.x, y ?? this.y)
            }
        },

        Utils: {
            setList: (list, index, value) => {
                [...list][index] = value;
                return list;
            },
            lists_foreach: {
                index: [0],
                value: [null],
                depth: 0
            },

            countString: (x, y) => {
                return y.length == 0 ? 0 : x.split(y).length - 1
            }
        }
    }

    class Extension {
        getInfo() {
            return {
                "id": "ajk0900wordle",
                "name": "Wordle",
                "color1": "#6aaa64",
                "blocks": [{
                    "opcode": "block_9078daf91379a6b8",
                    "text": "guess [1a2bd8cb41705437] with answer [028dc6c8178181b7]",
                    "blockType": "reporter",
                    "arguments": {
                        "1a2bd8cb41705437": {
                            "type": "string",
                            "defaultValue": "crane"
                        },
                        "028dc6c8178181b7": {
                            "type": "string",
                            "defaultValue": "plant"
                        }
                    }
                }, {
                    "opcode": "block_b02eedaf92e67088",
                    "text": "guess item [681688afc33b3138] with guess [e737b38c872259cf] and with answer [8de9a9ae39ea6485]",
                    "blockType": "reporter",
                    "arguments": {
                        "681688afc33b3138": {
                            "type": "number",
                            "defaultValue": 3
                        },
                        "e737b38c872259cf": {
                            "type": "string",
                            "defaultValue": "crane"
                        },
                        "8de9a9ae39ea6485": {
                            "type": "string",
                            "defaultValue": "plant"
                        }
                    }
                }, {
                    "opcode": "block_04b0e718f6f65187",
                    "text": "guess [c2880c46dc9f1174] is valid for answer [bb20a2ce733fd656] ?",
                    "blockType": "Boolean",
                    "arguments": {
                        "c2880c46dc9f1174": {
                            "type": "string",
                            "defaultValue": "crane"
                        },
                        "bb20a2ce733fd656": {
                            "type": "string",
                            "defaultValue": "plant"
                        }
                    }
                }, {
                    "opcode": "block_1b4a43f132919742",
                    "text": "guess [0cd4d91047bfa41b] solves [a45b8756dbeb4c07] ?",
                    "blockType": "Boolean",
                    "arguments": {
                        "0cd4d91047bfa41b": {
                            "type": "string",
                            "defaultValue": "crane"
                        },
                        "a45b8756dbeb4c07": {
                            "type": "string",
                            "defaultValue": "plant"
                        }
                    }
                }, {
                    "opcode": "block_63cdb02b978fa56e",
                    "text": "filter guesses [6d09e36eddcdfa92] with answer [1e094718242a1cc8] and result [28a9d57540524009]",
                    "blockType": "reporter",
                    "arguments": {
                        "6d09e36eddcdfa92": {
                            "type": "string",
                            "defaultValue": "plant, bland, grape, crate"
                        },
                        "1e094718242a1cc8": {
                            "type": "string",
                            "defaultValue": "crane"
                        },
                        "28a9d57540524009": {
                            "type": "string",
                            "defaultValue": "XXGGX"
                        }
                    }
                }]
            }
        }

        async block_9078daf91379a6b8(args) {
            if (((!((args["1a2bd8cb41705437"].length) == (args["028dc6c8178181b7"].length))) || (((args["1a2bd8cb41705437"].length) == Scratch.Cast.toNumber((0))) || ((args["028dc6c8178181b7"].length) == Scratch.Cast.toNumber((0)))))) {
                return (("INVALID"))
            } else {
                ExtForge.Variables.set("guessed text", Scratch.Cast.toString(("")))
                ExtForge.Variables.set("i", Scratch.Cast.toNumber((1)))
                ExtForge.Variables.set("remaining answer", Scratch.Cast.toString(("")))

                for (var temp_76ad8eae9b534cfb12b9c334 = 0; temp_76ad8eae9b534cfb12b9c334 < (args["028dc6c8178181b7"].length); temp_76ad8eae9b534cfb12b9c334++) {
                    if (((args["1a2bd8cb41705437"].substring((Number(ExtForge.Variables.get("i")) - (1)), Number(ExtForge.Variables.get("i")))) == (args["028dc6c8178181b7"].substring((Number(ExtForge.Variables.get("i")) - (1)), Number(ExtForge.Variables.get("i")))))) {
                        ExtForge.Variables.set("remaining answer", String.prototype.concat(String(ExtForge.Variables.get("remaining answer")), String("#")))
                    } else {
                        ExtForge.Variables.set("remaining answer", String.prototype.concat(String(ExtForge.Variables.get("remaining answer")), (args["028dc6c8178181b7"].substring((Number(ExtForge.Variables.get("i")) - (1)), Number(ExtForge.Variables.get("i"))))))
                    };
                    ExtForge.Variables.set("i", (Number(ExtForge.Variables.get("i")) + (1)))
                };

                ExtForge.Variables.set("i", Scratch.Cast.toNumber((1)))

                for (var temp_a482d820a7892853451b4bd9 = 0; temp_a482d820a7892853451b4bd9 < (args["028dc6c8178181b7"].length); temp_a482d820a7892853451b4bd9++) {
                    ExtForge.Variables.set("letter", (args["1a2bd8cb41705437"].substring((Number(ExtForge.Variables.get("i")) - (1)), Number(ExtForge.Variables.get("i")))))

                    if ((ExtForge.Variables.get("letter") ==
                            (args["028dc6c8178181b7"].substring((Number(ExtForge.Variables.get("i")) - (1)), Number(ExtForge.Variables.get("i")))))) {
                        ExtForge.Variables.set("guessed text", String.prototype.concat(String(ExtForge.Variables.get("guessed text")), String("G")))
                    } else {
                        if ((String(ExtForge.Variables.get("remaining answer")).includes(String(ExtForge.Variables.get("letter"))))) {
                            ExtForge.Variables.set("guessed text", String.prototype.concat(String(ExtForge.Variables.get("guessed text")), String("Y")))
                            ExtForge.Variables.set("rebuilt", Scratch.Cast.toString(("")))
                            ExtForge.Variables.set("used", Scratch.Cast.toNumber((0)))
                            ExtForge.Variables.set("j", Scratch.Cast.toNumber((1)))

                            for (var temp_836e97afd900c2eacebd2ab2 = 0; temp_836e97afd900c2eacebd2ab2 < (String(ExtForge.Variables.get("remaining answer")).length); temp_836e97afd900c2eacebd2ab2++) {
                                ExtForge.Variables.set("current", (String(ExtForge.Variables.get("remaining answer")).substring((Number(ExtForge.Variables.get("j")) - (1)), Number(ExtForge.Variables.get("j")))))

                                if (((ExtForge.Variables.get("current") ==
                                        ExtForge.Variables.get("letter")
                                    ) && (ExtForge.Variables.get("used") ==
                                        Scratch.Cast.toNumber((0))))) {
                                    ExtForge.Variables.set("rebuilt", String.prototype.concat(String(ExtForge.Variables.get("rebuilt")), String("#")))
                                    ExtForge.Variables.set("used", Scratch.Cast.toNumber((1)))
                                } else {
                                    ExtForge.Variables.set("rebuilt", String.prototype.concat(String(ExtForge.Variables.get("rebuilt")), String(ExtForge.Variables.get("current"))))
                                };
                                ExtForge.Variables.set("j", (Number(ExtForge.Variables.get("j")) + (1)))
                            };

                            ExtForge.Variables.set("remaining answer", ExtForge.Variables.get("rebuilt"))
                        } else {
                            ExtForge.Variables.set("guessed text", String.prototype.concat(String(ExtForge.Variables.get("guessed text")), String("X")))
                        };
                    };
                    ExtForge.Variables.set("i", (Number(ExtForge.Variables.get("i")) + (1)))
                };

                return (ExtForge.Variables.get("guessed text"))
            };
        }

        async block_b02eedaf92e67088(args) {
            const result = await extension["block_9078daf91379a6b8"]({
                "1a2bd8cb41705437": args["e737b38c872259cf"],
                "028dc6c8178181b7": args["8de9a9ae39ea6485"]
            });

            return result.substring(
                args["681688afc33b3138"] - 1,
                args["681688afc33b3138"]
            );
        }

        async block_04b0e718f6f65187(args) {
            if (((!((args["c2880c46dc9f1174"].length) == (args["bb20a2ce733fd656"].length))) || (((args["c2880c46dc9f1174"].length) == Scratch.Cast.toNumber((0))) || ((args["bb20a2ce733fd656"].length) == Scratch.Cast.toNumber((0)))))) {
                return (false)
            } else {
                return (true)
            };
        }

        async block_1b4a43f132919742(args) {
            if (((args["0cd4d91047bfa41b"] == args["a45b8756dbeb4c07"]) && (((args["0cd4d91047bfa41b"].length) > (0)) && ((args["a45b8756dbeb4c07"].length) > (0))))) {
                return (true)
            } else {
                return (false)
            };
        }

        async block_63cdb02b978fa56e(args) {
            ExtForge.Variables.set("filter i", Scratch.Cast.toNumber((1)));
            ExtForge.Variables.set("candidates", Scratch.Cast.toString(("")));

            const words = args["6d09e36eddcdfa92"].split(", ");

            for (let loop = 0; loop < words.length; loop++) {
                const candidate = words[Number(ExtForge.Variables.get("filter i")) - 1];

                const score = await extension["block_9078daf91379a6b8"]({
                    "1a2bd8cb41705437": args["1e094718242a1cc8"],
                    "028dc6c8178181b7": candidate
                });

                if (score == args["28a9d57540524009"]) {
                    ExtForge.Variables.set(
                        "candidates",
                        String(ExtForge.Variables.get("candidates")) + candidate + ", "
                    );
                }

                ExtForge.Variables.set("filter i", Number(ExtForge.Variables.get("filter i")) + 1);
            }

            const matches = String(ExtForge.Variables.get("candidates"));
            return matches ? matches.substring(0, matches.length - 2) : "";
        }
    }

    let extension = new Extension();
    // code compiled from extforge

    Scratch.extensions.register(extension);
})(Scratch);

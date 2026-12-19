
(function (Scratch) {
    'use strict';

    class InformationAndStuff {
        getInfo() {
            return {
                id: 'nevelinformation',
                name: 'Information and Stuff',
                color1: '#526B91',
                color2: '#405779',
                color3: '#304563',

                blocks: [
                    {
                        opcode: 'browserName',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'browser name'
                    },
                    {
                        opcode: 'operatingSystem',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'operating system'
                    },
                    {
                        opcode: 'screenWidth',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'screen width'
                    },
                    {
                        opcode: 'screenHeight',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'screen height'
                    },
                    {
                        opcode: 'language',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'preferred language'
                    },
                    {
                        opcode: 'currentDate',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'current date'
                    },
                    {
                        opcode: 'currentTime',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'current time'
                    },
                    {
                        opcode: 'onlineStatus',
                        blockType: Scratch.BlockType.BOOLEAN,
                        text: 'browser is online?'
                    }
                ]
            };
        }

        browserName() {
            const ua = navigator.userAgent;

            if (ua.includes('Edg/')) return 'Microsoft Edge';
            if (ua.includes('OPR/')) return 'Opera';
            if (ua.includes('Firefox/')) return 'Firefox';
            if (ua.includes('Chrome/')) return 'Google Chrome';
            if (ua.includes('Safari/')) return 'Safari';

            return 'Unknown';
        }

        operatingSystem() {
            const ua = navigator.userAgent;

            if (/Windows NT/i.test(ua)) return 'Windows';
            if (/Android/i.test(ua)) return 'Android';
            if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
            if (/Mac OS X/i.test(ua)) return 'macOS';
            if (/Linux/i.test(ua)) return 'Linux';

            return 'Unknown';
        }

        screenWidth() {
            return screen.width;
        }

        screenHeight() {
            return screen.height;
        }

        language() {
            return navigator.language || 'Unknown';
        }

        currentDate() {
            return new Date().toLocaleDateString();
        }

        currentTime() {
            return new Date().toLocaleTimeString();
        }

        onlineStatus() {
            return navigator.onLine;
        }
    }

    Scratch.extensions.register(new InformationAndStuff());
})(Scratch);

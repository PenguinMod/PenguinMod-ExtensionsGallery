(function (Scratch) {
    'use strict';

    
    const NA = null;

    function getValue(callback) {
        try {
            const value = callback();
            return value === undefined || value === null ? NA : value;
        } catch (error) {
            return NA;
        }
    }

    class InformationAndStuff {
        getInfo() {
            return {
                id: 'nevelinformation',
                name: 'Information and Stuff',
                menuIconURI: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiB2aWV3Qm94PSIwIDAgMTI4IDEyOCI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjIiIGZpbGw9IiM1MjZCOTEiLz4KPGNpcmNsZSBjeD0iNjQiIGN5PSI2NCIgcj0iMzgiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSIxMCIvPgo8Y2lyY2xlIGN4PSI2NCIgY3k9IjQyIiByPSI2IiBmaWxsPSIjZmZmIi8+CjxwYXRoIGQ9Ik02NCA1N3YzMCIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjEwIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+',
                color1: '#526B91',
                color2: '#405779',
                color3: '#304563',

                blocks: [
                    // PROJECT INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Project Information' },
                    { opcode: 'projectName', blockType: Scratch.BlockType.REPORTER, text: 'project name' },
                    { opcode: 'projectSize', blockType: Scratch.BlockType.REPORTER, text: 'project data size' },
                    { opcode: 'projectRuntime', blockType: Scratch.BlockType.REPORTER, text: 'project runtime' },
                    { opcode: 'projectSaved', blockType: Scratch.BlockType.REPORTER, text: 'project saved status' },

                    // DEVICE INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Device Information' },
                    { opcode: 'screenColorDepth', blockType: Scratch.BlockType.REPORTER, text: 'screen color depth' },
                    { opcode: 'pixelRatio', blockType: Scratch.BlockType.REPORTER, text: 'device pixel ratio' },
                    { opcode: 'touchscreen', blockType: Scratch.BlockType.REPORTER, text: 'touchscreen supported?' },
                    { opcode: 'cpuCores', blockType: Scratch.BlockType.REPORTER, text: 'logical CPU cores' },
                    { opcode: 'deviceMemory', blockType: Scratch.BlockType.REPORTER, text: 'device memory (approx. GB)' },
                    { opcode: 'orientation', blockType: Scratch.BlockType.REPORTER, text: 'screen orientation' },
                    { opcode: 'mobile', blockType: Scratch.BlockType.REPORTER, text: 'mobile device?' },

                    // BROWSER INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Browser Information' },
                    { opcode: 'browserName', blockType: Scratch.BlockType.REPORTER, text: 'browser name' },
                    { opcode: 'operatingSystem', blockType: Scratch.BlockType.REPORTER, text: 'operating system' },
                    { opcode: 'userAgent', blockType: Scratch.BlockType.REPORTER, text: 'browser user agent' },
                    { opcode: 'browserLanguage', blockType: Scratch.BlockType.REPORTER, text: 'browser language' },
                    { opcode: 'cookies', blockType: Scratch.BlockType.REPORTER, text: 'cookies enabled?' },
                    { opcode: 'vendor', blockType: Scratch.BlockType.REPORTER, text: 'browser vendor' },
                    { opcode: 'platform', blockType: Scratch.BlockType.REPORTER, text: 'browser platform' },
                    { opcode: 'javascript', blockType: Scratch.BlockType.REPORTER, text: 'JavaScript enabled?' },

                    // DISPLAY INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Display Information' },
                    { opcode: 'screenWidth', blockType: Scratch.BlockType.REPORTER, text: 'screen width' },
                    { opcode: 'screenHeight', blockType: Scratch.BlockType.REPORTER, text: 'screen height' },
                    { opcode: 'availableWidth', blockType: Scratch.BlockType.REPORTER, text: 'available screen width' },
                    { opcode: 'availableHeight', blockType: Scratch.BlockType.REPORTER, text: 'available screen height' },
                    { opcode: 'windowWidth', blockType: Scratch.BlockType.REPORTER, text: 'window width' },
                    { opcode: 'windowHeight', blockType: Scratch.BlockType.REPORTER, text: 'window height' },
                    { opcode: 'fullscreen', blockType: Scratch.BlockType.REPORTER, text: 'fullscreen?' },
                    { opcode: 'zoom', blockType: Scratch.BlockType.REPORTER, text: 'device pixel ratio (zoom approximation)' },

                    // CONNECTION INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Connection Information' },
                    { opcode: 'online', blockType: Scratch.BlockType.REPORTER, text: 'browser online status' },
                    { opcode: 'connectionType', blockType: Scratch.BlockType.REPORTER, text: 'connection type' },
                    { opcode: 'connectionSpeed', blockType: Scratch.BlockType.REPORTER, text: 'estimated download speed (Mbps)' },
                    { opcode: 'effectiveType', blockType: Scratch.BlockType.REPORTER, text: 'effective connection type' },

                    // CONNECTION EVENTS
                    { blockType: Scratch.BlockType.LABEL, text: 'Connection Events' },
                    {
                        opcode: 'whenOnline',
                        blockType: Scratch.BlockType.HAT,
                        text: 'when browser goes online',
                        isEdgeActivated: true
                    },
                    {
                        opcode: 'whenOffline',
                        blockType: Scratch.BlockType.HAT,
                        text: 'when browser goes offline',
                        isEdgeActivated: true
                    }
                ]
            };
        }

        // PenguinMod-specific project information APIs are not available here yet.
        projectName() { return NA; }
        projectSize() { return NA; }
        projectRuntime() { return NA; }
        projectSaved() { return NA; }

        // DEVICE INFORMATION
        screenColorDepth() {
            return getValue(() => screen.colorDepth);
        }

        pixelRatio() {
            return getValue(() => window.devicePixelRatio);
        }

        touchscreen() {
            return getValue(() => navigator.maxTouchPoints > 0 ? 'Yes' : 'No');
        }

        cpuCores() {
            return getValue(() => navigator.hardwareConcurrency);
        }

        deviceMemory() {
            return getValue(() => navigator.deviceMemory);
        }

        orientation() {
            return getValue(() => screen.orientation.type);
        }

        mobile() {
            return getValue(() =>
                /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? 'Yes' : 'No'
            );
        }

        // BROWSER INFORMATION
        browserName() {
            const ua = navigator.userAgent;
            if (ua.includes('Edg/')) return 'Microsoft Edge';
            if (ua.includes('OPR/')) return 'Opera';
            if (ua.includes('Firefox/')) return 'Firefox';
            if (ua.includes('Chrome/')) return 'Google Chrome';
            if (ua.includes('Safari/')) return 'Safari';
            return NA;
        }

        operatingSystem() {
            const ua = navigator.userAgent;
            if (/Windows NT/i.test(ua)) return 'Windows';
            if (/Android/i.test(ua)) return 'Android';
            if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
            if (/Mac OS X/i.test(ua)) return 'macOS';
            if (/Linux/i.test(ua)) return 'Linux';
            return NA;
        }

        userAgent() {
            return getValue(() => navigator.userAgent);
        }

        browserLanguage() {
            return getValue(() => navigator.language);
        }

        cookies() {
            return getValue(() => navigator.cookieEnabled ? 'Yes' : 'No');
        }

        vendor() {
            return getValue(() => navigator.vendor);
        }

        platform() {
            return getValue(() => navigator.platform);
        }

        javascript() {
            return 'Yes';
        }

        // DISPLAY INFORMATION
        screenWidth() {
            return getValue(() => screen.width);
        }

        screenHeight() {
            return getValue(() => screen.height);
        }

        availableWidth() {
            return getValue(() => screen.availWidth);
        }

        availableHeight() {
            return getValue(() => screen.availHeight);
        }

        windowWidth() {
            return getValue(() => window.innerWidth);
        }

        windowHeight() {
            return getValue(() => window.innerHeight);
        }

        fullscreen() {
            return getValue(() => document.fullscreenElement ? 'Yes' : 'No');
        }

        zoom() {
            return getValue(() => window.devicePixelRatio);
        }

        // CONNECTION INFORMATION
        online() {
            return getValue(() => navigator.onLine ? 'Online' : 'Offline');
        }

        connectionType() {
            return getValue(() => navigator.connection?.type);
        }

        connectionSpeed() {
            return getValue(() => navigator.connection?.downlink);
        }

        effectiveType() {
            return getValue(() => navigator.connection?.effectiveType);
        }

        // CONNECTION EVENTS
        whenOnline() {
            return navigator.onLine;
        }

        whenOffline() {
            return !navigator.onLine;
        }
    }

    Scratch.extensions.register(new InformationAndStuff());
})(Scratch);

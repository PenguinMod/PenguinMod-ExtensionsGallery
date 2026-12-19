
(function (Scratch) {
    'use strict';

    const NA = 'Not available';

    function getValue(callback) {
        try {
            const value = callback();

            if (value === undefined || value === null || value === '') {
                return NA;
            }

            return value;
        } catch (error) {
            return NA;
        }
    }

    class InformationAndStuff {
        constructor() {
            this.lastAction = NA;
        }

        getInfo() {
    return {
        id: 'nevelinformation',
        name: 'Information and Stuff',

        menuIconURI: "data:image/webp;base64,data:image/webp;base64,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",
        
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

                    // TIME AND DATE
                    { blockType: Scratch.BlockType.LABEL, text: 'Time and Date' },
                    { opcode: 'currentDate', blockType: Scratch.BlockType.REPORTER, text: 'current date' },
                    { opcode: 'currentTime', blockType: Scratch.BlockType.REPORTER, text: 'current time' },
                    { opcode: 'year', blockType: Scratch.BlockType.REPORTER, text: 'current year' },
                    { opcode: 'month', blockType: Scratch.BlockType.REPORTER, text: 'current month' },
                    { opcode: 'day', blockType: Scratch.BlockType.REPORTER, text: 'current day' },
                    { opcode: 'weekday', blockType: Scratch.BlockType.REPORTER, text: 'day of the week' },
                    { opcode: 'hour', blockType: Scratch.BlockType.REPORTER, text: 'current hour' },
                    { opcode: 'minute', blockType: Scratch.BlockType.REPORTER, text: 'current minute' },
                    { opcode: 'second', blockType: Scratch.BlockType.REPORTER, text: 'current second' },
                    { opcode: 'timezone', blockType: Scratch.BlockType.REPORTER, text: 'time zone' },
                    { opcode: 'utcOffset', blockType: Scratch.BlockType.REPORTER, text: 'UTC offset (minutes)' },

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

                    // ACTIONS
                    { blockType: Scratch.BlockType.LABEL, text: 'Actions' },
                    {
                        opcode: 'openWebsite',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'open website [URL]',
                        arguments: {
                            URL: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: 'https://example.com'
                            }
                        }
                    },
                    {
                        opcode: 'copyText',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'copy [TEXT] to clipboard',
                        arguments: {
                            TEXT: {
                                type: Scratch.ArgumentType.STRING,
                                defaultValue: 'Hello!'
                            }
                        }
                    },
                    {
                        opcode: 'requestFullscreen',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'request fullscreen'
                    },
                    {
                        opcode: 'refreshInformation',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'refresh information'
                    },
                    {
                        opcode: 'exitFullscreen',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'exit fullscreen'
                    },
                    {
                        opcode: 'actionStatus',
                        blockType: Scratch.BlockType.REPORTER,
                        text: 'last action status'
                    },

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

        // PROJECT INFORMATION
        // Requires PenguinMod-specific project APIs.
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
            return getValue(() =>
                navigator.maxTouchPoints > 0 ? 'Yes' : 'No'
            );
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
                /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
                    ? 'Yes' : 'No'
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
            return getValue(() =>
                navigator.cookieEnabled ? 'Yes' : 'No'
            );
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

        // TIME AND DATE
        currentDate() {
            return getValue(() => new Date().toLocaleDateString());
        }

        currentTime() {
            return getValue(() => new Date().toLocaleTimeString());
        }

        year() { return new Date().getFullYear(); }
        month() { return new Date().getMonth() + 1; }
        day() { return new Date().getDate(); }

        weekday() {
            return getValue(() =>
                new Date().toLocaleDateString(undefined, {
                    weekday: 'long'
                })
            );
        }

        hour() { return new Date().getHours(); }
        minute() { return new Date().getMinutes(); }
        second() { return new Date().getSeconds(); }

        timezone() {
            return getValue(() =>
                Intl.DateTimeFormat().resolvedOptions().timeZone
            );
        }

        utcOffset() {
            return new Date().getTimezoneOffset();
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
            return getValue(() =>
                document.fullscreenElement ? 'Yes' : 'No'
            );
        }

        zoom() {
            return getValue(() => window.devicePixelRatio);
        }

        // CONNECTION INFORMATION
        online() {
            return getValue(() =>
                navigator.onLine ? 'Online' : 'Offline'
            );
        }

        connectionType() {
            return getValue(() => navigator.connection.type);
        }

        connectionSpeed() {
            return getValue(() => navigator.connection.downlink);
        }

        effectiveType() {
            return getValue(() => navigator.connection.effectiveType);
        }

        // ACTION STATUS
        actionStatus() {
            return this.lastAction;
        }

        // OPEN WEBSITE
        openWebsite(args) {
            try {
                const url = new URL(args.URL);

                if (!['https:', 'http:'].includes(url.protocol)) {
                    this.lastAction = 'Invalid URL';
                    return;
                }

                const opened = window.open(url.href, '_blank');

                if (opened) {
                    opened.opener = null;
                    this.lastAction = 'Website opened';
                } else {
                    this.lastAction = 'Popup blocked or unavailable';
                }
            } catch (error) {
                this.lastAction = 'Invalid URL';
            }
        }

        // COPY TEXT
        async copyText(args) {
            try {
                if (!navigator.clipboard?.writeText) {
                    this.lastAction = NA;
                    return;
                }

                await navigator.clipboard.writeText(String(args.TEXT));
                this.lastAction = 'Copied';
            } catch (error) {
                this.lastAction = 'Permission denied or unavailable';
            }
        }

        // REQUEST FULLSCREEN
        async requestFullscreen() {
            try {
                if (!document.documentElement.requestFullscreen) {
                    this.lastAction = NA;
                    return;
                }

                await document.documentElement.requestFullscreen();
                this.lastAction = 'Fullscreen enabled';
            } catch (error) {
                this.lastAction = 'Permission denied or unavailable';
            }
        }

        // EXIT FULLSCREEN
        async exitFullscreen() {
            try {
                if (!document.exitFullscreen) {
                    this.lastAction = NA;
                    return;
                }

                await document.exitFullscreen();
                this.lastAction = 'Fullscreen exited';
            } catch (error) {
                this.lastAction = 'Permission denied or unavailable';
            }
        }

        // REFRESH INFORMATION
        refreshInformation() {
            // Information is read live, so no cache needs clearing.
            this.lastAction = 'Information refreshed';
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

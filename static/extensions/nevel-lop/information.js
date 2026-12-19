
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

        menuIconURI: "data:image/svg+xml;base64,data:image/png;base64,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",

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

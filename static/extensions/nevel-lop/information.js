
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

        menuIconURI: "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyBpZD0iTGF5ZXJfMSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2ZXJzaW9uPSIxLjEiIHZpZXdCb3g9IjAgMCA1MTIgNTEyIj4KICA8IS0tIEdlbmVyYXRvcjogQWRvYmUgSWxsdXN0cmF0b3IgMzEuMC4wLCBTVkcgRXhwb3J0IFBsdWctSW4gU1ZHIFZlcnNpb246IDIuMS41IEJ1aWxkIDg0KSAgLS0+CiAgPGRlZnM+CiAgICA8c3R5bGU+CiAgICAgIC5zdDAgewogICAgICAgIGZpbGw6ICM1MjZiOTE7CiAgICAgIH0KCiAgICAgIC5zdDEgewogICAgICAgIGZpbGw6ICNmZmY7CiAgICAgIH0KICAgIDwvc3R5bGU+CiAgPC9kZWZzPgogIDxyZWN0IGNsYXNzPSJzdDAiIHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIi8+CiAgPGc+CiAgICA8cGF0aCBjbGFzcz0ic3QxIiBkPSJNMTc2LjUxLDIzMi4wM2MyMC4yNi0xOC42LDQxLjc3LTQxLjgzLDg0LjUyLTI1LjYzLDMyLjg2LDEyLjQ1LTQxLjM1LDE2My4zOCAwLDE4Mi43MywxMS4wNiw1LjE4LDMyLjQsMS45MSw3Ni4zNS0yOS4yMSIvPgogICAgPGc+CiAgICAgIDxwYXRoIGNsYXNzPSJzdDEiIGQ9Ik0yNzAuOTYsNDEwLjM2Yy02LjYxLDAtMTIuNTktMS4zLTE4LjA2LTMuODYtNy4xNC0zLjM0LTE2LjYtMTAuNTYtMjEuMTUtMjUuOTgtMi40Ni04LjM1LTMuMjktMTguNDEtMi41My0zMC43NSwxLjI0LTIwLjE1LDYuNTMtNDMuNzIsMTEuNjQtNjYuNTIsMy40My0xNS4zMSw2LjY4LTI5Ljc4LDguNDEtNDEuOTIsMS40NS0xMC4xNywxLjM3LTE1LjY0LDEuMDctMTguMzctMjUuMjUtOC4yMS0zNy45MSwxLjkyLTU3LjQsMTkuOTlxLTEuNzQsMS42Mi0zLjQ3LDMuMjFsLTI1LjkzLTI4LjI2cTEuNjYtMS41MiwzLjMyLTMuMDdjMTAuNS05LjczLDIyLjM5LTIwLjc1LDM4LjM5LTI3LjM3LDE5LjMtNy45NywzOS43Ni03LjY0LDYyLjU3LDEsNS41MiwyLjA5LDE1LjM1LDcuODIsMTkuMjYsMjIuNzMsMS43NSw2LjY5LDIuMjEsMTQuODMsMS4zOCwyNC45LTEuMywxNi01LjYxLDM1LjIxLTEwLjE3LDU1LjU1LTQuMjgsMTkuMDYtOC43LDM4Ljc2LTEwLjMzLDU0Ljk4LTEuODUsMTguMjcuNzUsMjQuMDMsMS40NCwyNS4yLDEuOTUsLjM2LDE1Ljk1LDEuNDQsNTYuOS0yNy41NWwyMi4xNiwzMS4zMUMzMTUuMjUsMzk5LjA5LDI5MC40LDE5LjA2LDI3MC45Niw0MTAuMzZaIi8+CiAgICAgIDxnPgogICAgICAgIDxjaXJjbGUgY2xhc3M9InN0MSIgY3g9IjI1Ni45NCIgY3k9IjEzMi42MSIgcj0iMTUuMzEiLz4KICAgICAgICA8cGF0aCBjbGFzcz0ic3QxIiBkPSJNMjU2Ljk0LDE2My41N2MtMTcuMDcsMC0zMC45Ni0xMy44OS0zMC45Ni0zMC45NnMxMy44OS0zMC45NywzMC45Ni0zMC45NywzMC45NywxMy44OSwzMC45NywzMC45N1MyNzQuMDIsMTYzLjU3LDI1Ni45NCwxNjMuNTdaIi8+CiAgICAgIDwvZz4KICAgICAgPHJlY3QgY2xhc3M9InN0MSIgeD0iMTg4Ljc0IiB5PSIyNDMuMzkiIHdpZHRoPSI4My4xMiIgaGVpZ2h0PSIzNS41NCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjUyLjEyIC04Ni4zNikgcm90YXRlKDQ1KSIvPgogICAgICA8cmVjdCBjbGFzcz0ic3QxIiB4PSIyNDMuOTUiIHk9IjMxMC43NyIgd2lkdGg9IjgzLjEyIiBoZWlnaHQ9IjM1LjU0IiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgzMTUuOTMgLTEwNS42Nikgcm90YXRlKDQ1KSIvPgogICAgPC9nPgogIDwvZz4KPC9zdmc+",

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

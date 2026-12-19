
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

    function getNavigatorValue(property) {
        return getValue(() => navigator[property]);
    }

    class InformationAndStuff {
        getInfo() {
            return {
                id: 'nevelinformation',
                name: 'Information and Stuff',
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
                    { opcode: 'userAgent', blockType: Scratch.BlockType.REPORTER, text: 'browser user agent' },
                    { opcode: 'browserLanguage', blockType: Scratch.BlockType.REPORTER, text: 'browser language' },
                    { opcode: 'cookies', blockType: Scratch.BlockType.REPORTER, text: 'cookies enabled?' },
                    { opcode: 'vendor', blockType: Scratch.BlockType.REPORTER, text: 'browser vendor' },
                    { opcode: 'platform', blockType: Scratch.BlockType.REPORTER, text: 'browser platform' },
                    { opcode: 'javascript', blockType: Scratch.BlockType.REPORTER, text: 'JavaScript enabled?' },

                    // TIME AND DATE
                    { blockType: Scratch.BlockType.LABEL, text: 'Time and Date' },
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
                    { opcode: 'availableWidth', blockType: Scratch.BlockType.REPORTER, text: 'available screen width' },
                    { opcode: 'availableHeight', blockType: Scratch.BlockType.REPORTER, text: 'available screen height' },
                    { opcode: 'windowWidth', blockType: Scratch.BlockType.REPORTER, text: 'window width' },
                    { opcode: 'windowHeight', blockType: Scratch.BlockType.REPORTER, text: 'window height' },
                    { opcode: 'fullscreen', blockType: Scratch.BlockType.REPORTER, text: 'fullscreen?' },
                    { opcode: 'zoom', blockType: Scratch.BlockType.REPORTER, text: 'page zoom approximation' },

                    // CONNECTION INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Connection Information' },
                    { opcode: 'online', blockType: Scratch.BlockType.REPORTER, text: 'browser online?' },
                    { opcode: 'connectionType', blockType: Scratch.BlockType.REPORTER, text: 'connection type' },
                    { opcode: 'connectionSpeed', blockType: Scratch.BlockType.REPORTER, text: 'estimated download speed (Mbps)' },
                    { opcode: 'effectiveType', blockType: Scratch.BlockType.REPORTER, text: 'effective connection type' }
                ]
            };
        }

        // PROJECT INFORMATION
        // These require a verified PenguinMod project API.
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
            return getNavigatorValue('hardwareConcurrency');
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
        userAgent() {
            return getNavigatorValue('userAgent');
        }

        browserLanguage() {
            return getNavigatorValue('language');
        }

        cookies() {
            return getValue(() =>
                navigator.cookieEnabled ? 'Yes' : 'No'
            );
        }

        vendor() {
            return getNavigatorValue('vendor');
        }

        platform() {
            return getNavigatorValue('platform');
        }

        javascript() {
            return 'Yes';
        }

        // TIME AND DATE
        year() { return new Date().getFullYear(); }
        month() { return new Date().getMonth() + 1; }
        day() { return new Date().getDate(); }

        weekday() {
            return getValue(() =>
                new Date().toLocaleDateString(undefined, { weekday: 'long' })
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
    }

    Scratch.extensions.register(new InformationAndStuff());

})(Scratch);

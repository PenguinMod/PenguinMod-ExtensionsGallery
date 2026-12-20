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
        constructor() {
            // Track the last known state so hats only fire on real transitions.
            this.lastOnlineState = navigator.onLine;

            window.addEventListener('online', () => {
                if (!this.lastOnlineState) {
                    this.lastOnlineState = true;
                    Scratch.vm.runtime.startHats('nevelinformation_whenOnline');
                }
            });

            window.addEventListener('offline', () => {
                if (this.lastOnlineState) {
                    this.lastOnlineState = false;
                    Scratch.vm.runtime.startHats('nevelinformation_whenOffline');
                }
            });
        }

        getInfo() {
            return {
                id: 'nevelinformation',
                name: 'Information and Stuff',
                color1: '#526B91',
                color2: '#405779',
                color3: '#304563',
                menuIconURI: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7DAAAOwwHHb6hkAAAAGXRFWHRTb2Z0d2FyZQB3d3cuaW5rc2NhcGUub3Jnm+48GgAAA/5JREFUWIW1l39o1GUcx1+fZ3fux9mdjpQNEjIYhoW12ZYmjtwKm64pNUbRDzIC4ZabIoz6Z4QFNhJxG7t+kBhEv84lWbaK2MRAJkU6V4iw0MlmzrS53e12+3Hf79Mf22637bb7fo/1/uv7fD7P53m/uHu+n+f5itYaK9pW1ehO17oUzRbgIeBeYNlkegDoFpEOU+s2Izzy/cmjNUEr60oigApv/ZqIkhqB54F0S7QwjOYLcVDXXF/VlRRA2e6PMpzO0QOgqwGHRePZGtfoI56Qp/bYsVdGLAOUVzfkaJMTaB5M0nimNOeImM98/eHeGwkByqsac7WpfwJWLIr5tHrF1NubfdWd8wKUVzfkaIOz/4N5FIJxsyD2l4gC7Nr1SVrAFTjHxA5PqIz0Jex8Yj1LnA5Otp7nzmDIEoEIvyunsdl/eF8YQE0lAq7gO1bNAXY/V8SzW/N5uiiX/a+WWC1Da9ZHxtQbU2MFE6/a5G63rFVZmdPP2ZkLzJwrQfZXVPqyogARJTXYfNVOne7ANE20hm9bL9gCAFyGRGoBpGRPgzvd1DeADLurLPe4cKQobvVbanqzFYqER7Id6VqX2jFfkXkXhfn3k3W3h+DwCJ2Xe5IFcDkyUrc5Jnt7QonAzicfoaKkgCXO6X9rR3EeLWcucvT4GfsIWooUFnd+RcmjvFj22AzzKRVtWGvfHECzTgGrrcz9+eyfjI6Nx82lpTpRSuwDiL5PAW4rc/sHQ9TWn2B0LDInFxgKY5rWjvVZBB6VeNK0/rp2k6q3PyU4FJ4R7+3rT8J8QgoI2Cm4fSdIzXtfMRAcjsa6rt1M0l4PKuCq3bJ//g1w6OOW6HhpelqS/nJFiUhHMrXL3a7oc9HGtRRvfMD+IqIvKlPrtmQA7onp/yLgfaGYksJ1ttbQQqtyaMcpwNpZGqOVmXNfntcqHqesONfqEiGH6fxB+Zu8Q2i+tAuQluqMG39pxyayVy6Lm4uViHzub/IOKQBxUAfE7zLzqH9wKG5cKcWmvJxE5WMYxrsweRw311d1afQROwBt7ZeIGMaMWG9fPwc/+I7mH39bsFYLh5t9e69AzB3AE/LUBjICmxE2WAHovn6bNw8dpzB/DUoJnZd7OH+p20JHlPYR4a3oKPZSWlHpyzLE+BX0KisQSejvFMMo8L+/7/pUYEYr9jd5+8Q0S4HexfeWHkPUU7HmcwAAmn3VnSlK8oBfFtG8PUWnFHzT+PofszNxDyN/w55b7pB7q0YfIIkeEaMx4GBYscXf5O2Li5bw47TSlzV5gXwZcC04eVoh4DMxzbqp3T6fEgLEgCw11Pj2iSucPAx6Nchkx9EDIFdFcwHhtNKOFn+TN36jmKX/ADQme1w3T8KyAAAAAElFTkSuQmCC',
                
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
                    { opcode: 'touchscreen', blockType: Scratch.BlockType.BOOLEAN, text: 'touchscreen supported?' },
                    { opcode: 'cpuCores', blockType: Scratch.BlockType.REPORTER, text: 'logical CPU cores' },
                    { opcode: 'orientation', blockType: Scratch.BlockType.REPORTER, text: 'screen orientation' },
                    { opcode: 'mobile', blockType: Scratch.BlockType.BOOLEAN, text: 'mobile device?' },

                    // BROWSER INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Browser Information' },
                    { opcode: 'browserName', blockType: Scratch.BlockType.REPORTER, text: 'browser name' },
                    { opcode: 'operatingSystem', blockType: Scratch.BlockType.REPORTER, text: 'operating system' },
                    { opcode: 'userAgent', blockType: Scratch.BlockType.REPORTER, text: 'browser user agent' },
                    { opcode: 'browserLanguage', blockType: Scratch.BlockType.REPORTER, text: 'browser language' },
                    { opcode: 'cookies', blockType: Scratch.BlockType.BOOLEAN, text: 'cookies enabled?' },
                    { opcode: 'vendor', blockType: Scratch.BlockType.REPORTER, text: 'browser vendor' },
                    { opcode: 'platform', blockType: Scratch.BlockType.REPORTER, text: 'browser platform' },
                    { opcode: 'javascript', blockType: Scratch.BlockType.BOOLEAN, text: 'JavaScript enabled?' },

                    // DISPLAY INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Display Information' },
                    { opcode: 'screenWidth', blockType: Scratch.BlockType.REPORTER, text: 'screen width' },
                    { opcode: 'screenHeight', blockType: Scratch.BlockType.REPORTER, text: 'screen height' },
                    { opcode: 'availableWidth', blockType: Scratch.BlockType.REPORTER, text: 'available screen width' },
                    { opcode: 'availableHeight', blockType: Scratch.BlockType.REPORTER, text: 'available screen height' },
                    { opcode: 'windowWidth', blockType: Scratch.BlockType.REPORTER, text: 'window width' },
                    { opcode: 'windowHeight', blockType: Scratch.BlockType.REPORTER, text: 'window height' },
                    { opcode: 'fullscreen', blockType: Scratch.BlockType.BOOLEAN, text: 'fullscreen?' },

                    // CONNECTION INFORMATION
                    { blockType: Scratch.BlockType.LABEL, text: 'Connection Information' },
                    { opcode: 'online', blockType: Scratch.BlockType.REPORTER, text: 'browser online status' },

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
            return getValue(() => navigator.maxTouchPoints > 0);
        }

        cpuCores() {
            return getValue(() => navigator.hardwareConcurrency);
        }

        orientation() {
            return getValue(() => screen.orientation.type);
        }

        mobile() {
            return getValue(() =>
                /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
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
            return getValue(() => navigator.cookieEnabled);
        }

        vendor() {
            return getValue(() => navigator.vendor);
        }

        platform() {
            return getValue(() => navigator.platform);
        }

        javascript() {
            return true;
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
            return getValue(() => Boolean(document.fullscreenElement));
        }

        // CONNECTION INFORMATION
        online() {
            return getValue(() => navigator.onLine ? 'Online' : 'Offline');
        }

        // The hats are started by the online/offline event listeners above.
        whenOnline() {
            return false;
        }

        whenOffline() {
            return false;
        }
    }

    Scratch.extensions.register(new InformationAndStuff());
})(Scratch);

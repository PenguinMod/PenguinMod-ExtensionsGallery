// duplicate the import line and change the variable name
// then use the path to the md file and then add ?raw
// ex:
//      "./test.md?raw"
//      "./particle-tools.md?raw"
import PageParticleTools from "./particle-tools.md?raw";

// Extra Control (unlisted)
import PageExtraControl from "./Extra-Control.md?raw";
// Free Servers
import PageFreeServers from "./FreeServers.md?raw";

// TurboWeather
import PageTurboWeather from "./TurboWeather.md?raw";

// Number Utilities
import PageNumberUtilities from "./NumberUtilities.md?raw";

// PenguinAI
import PagePenguinAI from "./PenguinAI.md?raw";

// AuthPenguin
import PageAuthPenguin from "./AuthPenguin.md?raw";

// YeetYourFiles
import PageYeetYourFiles from "./YeetYourFiles.md?raw";

// iCastRays
import PageICastRays from "./ICastRays.md?raw";

import PageMoreTypes from "./More-Types.md?raw";

// Boxed Physics
import BoxedPhysics from "./BoxedPhysics.md?raw";

//Paint Utils
import PaintUtils from "./PaintUtils.md?raw";

// Resolution
import Resolution from "./Resolution.md?raw";

// Project Interfaces
import ProjectInterfaces from "./ProjectInterfaces.md?raw";

// Date Format V2
import DateFormatV2 from "./DateFormatV2.md?raw";

// HTML Documents
import HTMLDocuments from "./HtmlDocuments.md?raw";
// ODE
import ODE from "./ODE.md?raw";

// TurboSynth
import TurboSynth from "./TurboSynth.md?raw";

// WebAssembly
import PageWebAssembly from "./WebAssembly.md?raw";

export default {
    // the key is the path to the docs page
    // so you can do "sharkpool-particle-tools" for example
    // you cant use / like "sharkpool/particle-tools" yet
    "particle-tools": PageParticleTools,
    "Extra-Control": PageExtraControl,

    // FreeServers
    "FreeServers": PageFreeServers,

    //TurboWeather
    "TurboWeather": PageTurboWeather,

    // Number Utilities
    "NumberUtilities": PageNumberUtilities,

    // PenguinAI
    "PenguinAI": PagePenguinAI,

    // AuthPenguin
    "AuthPenguin": PageAuthPenguin,

    // YeetYourFiles
    "YeetYourFiles": PageYeetYourFiles,

    "ICastRays": PageICastRays,

    "more-types": PageMoreTypes,

    // Boxed Physics
    "BoxedPhysics": BoxedPhysics,

    //Paint Utils
    "PaintUtils": PaintUtils,
    
    // Resolution
    "Resolution": Resolution,

    // Project Interfaces
    "ProjectInterfaces": ProjectInterfaces,

    "DateFormatV2": DateFormatV2

    // HTML Documents
    "HTMLDocuments": HTMLDocuments,
    "DateFormatV2": DateFormatV2,

    // ODE
    "ODE": ODE,

    // TurboSynth
    "TurboSynth": TurboSynth,

    // WebAssembly
    "WebAssembly": PageWebAssembly
};

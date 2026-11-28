[1mdiff --git a/angular.json b/angular.json[m
[1mindex 5ff5e75..217f0ea 100644[m
[1m--- a/angular.json[m
[1m+++ b/angular.json[m
[36m@@ -48,7 +48,13 @@[m
                   "maximumError": "35kB"[m
                 }[m
               ],[m
[31m-              "outputHashing": "all"[m
[32m+[m[32m              "outputHashing": "all",[m
[32m+[m[32m              "fileReplacements": [[m
[32m+[m[32m                {[m
[32m+[m[32m                  "replace": "src/environments/environment.ts",[m
[32m+[m[32m                  "with": "src/environments/environment.prod.ts"[m
[32m+[m[32m                }[m
[32m+[m[32m              ][m
             },[m
             "development": {[m
               "optimization": false,[m
[1mdiff --git a/package-lock.json b/package-lock.json[m
[1mindex fb31a25..8b64b89 100644[m
[1m--- a/package-lock.json[m
[1m+++ b/package-lock.json[m
[36m@@ -14,6 +14,7 @@[m
         "@angular/forms": "^22.2.0",[m
         "@angular/platform-browser": "^22.2.0",[m
         "@angular/router": "^22.2.0",[m
[32m+[m[32m        "@auth0/auth0-angular": "^2.16.0",[m
         "rxjs": "~7.8.0",[m
         "tslib": "^2.3.0"[m
       },[m
[36m@@ -543,6 +544,43 @@[m
         "node": "^22.22.2 || ^24.15.0 || >=26.0.0"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/@auth0/auth0-angular": {[m
[32m+[m[32m      "version": "2.16.0",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/@auth0/auth0-angular/-/auth0-angular-2.16.0.tgz",[m
[32m+[m[32m      "integrity": "sha512-WSNJvrG+LjskF0vBQwkdkRt+d8ZQf8UG+LCcGzSbKZA5n4e2a13lujmwAO893N+PgPjyiwE3w7xNliHN903XTw==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "dependencies": {[m
[32m+[m[32m        "@auth0/auth0-spa-js": "^2.30.0",[m
[32m+[m[32m        "tslib": "^2.0.0"[m
[32m+[m[32m      },[m
[32m+[m[32m      "peerDependencies": {[m
[32m+[m[32m        "@angular/common": ">=13",[m
[32m+[m[32m        "@angular/core": ">=13",[m
[32m+[m[32m        "@angular/router": ">=13"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
[32m+[m[32m    "node_modules/@auth0/auth0-auth-js": {[m
[32m+[m[32m      "version": "1.18.0",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/@auth0/auth0-auth-js/-/auth0-auth-js-1.18.0.tgz",[m
[32m+[m[32m      "integrity": "sha512-3O3fo2IdToP8x1ZlpQy9/hl37E7Xz1/+bFZR/nLwbmb+zXQT1UYFST1/YY0fqHnqHG2zxzJfBhZ/I0ACjKjY5g==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "dependencies": {[m
[32m+[m[32m        "jose": "^6.0.8",[m
[32m+[m[32m        "openid-client": "^6.8.0"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
[32m+[m[32m    "node_modules/@auth0/auth0-spa-js": {[m
[32m+[m[32m      "version": "2.30.0",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/@auth0/auth0-spa-js/-/auth0-spa-js-2.30.0.tgz",[m
[32m+[m[32m      "integrity": "sha512-jqsVox2+TiBZf0Zh5h9iITh7W6a/WCGAMLuqniz+PTg2afVggbOBDmieo1zwOp8zQoY3RPguN4l5mvLDmxu7EQ==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "dependencies": {[m
[32m+[m[32m        "@auth0/auth0-auth-js": "^1.17.0",[m
[32m+[m[32m        "browser-tabs-lock": "^1.3.0",[m
[32m+[m[32m        "dpop": "^2.1.1",[m
[32m+[m[32m        "es-cookie": "~1.3.2"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/@babel/code-frame": {[m
       "version": "8.0.6",[m
       "resolved": "https://registry.npmjs.org/@babel/code-frame/-/code-frame-8.0.6.tgz",[m
[36m@@ -3900,6 +3938,16 @@[m
         "url": "https://github.com/sponsors/fb55"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/browser-tabs-lock": {[m
[32m+[m[32m      "version": "1.3.0",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/browser-tabs-lock/-/browser-tabs-lock-1.3.0.tgz",[m
[32m+[m[32m      "integrity": "sha512-g6nHaobTiT0eMZ7jh16YpD2kcjAp+PInbiVq3M1x6KKaEIVhT4v9oURNIpZLOZ3LQbQ3XYfNhMAb/9hzNLIWrw==",[m
[32m+[m[32m      "hasInstallScript": true,[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "dependencies": {[m
[32m+[m[32m        "lodash": ">=4.17.21"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/browserslist": {[m
       "version": "4.29.5",[m
       "resolved": "https://registry.npmjs.org/browserslist/-/browserslist-4.29.5.tgz",[m
[36m@@ -4315,6 +4363,15 @@[m
         "url": "https://github.com/fb55/domutils?sponsor=1"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/dpop": {[m
[32m+[m[32m      "version": "2.1.2",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/dpop/-/dpop-2.1.2.tgz",[m
[32m+[m[32m      "integrity": "sha512-hN3XjjCcgYWmNL8DFAV1Z3alXIvLolvjis189NI/U4k4Iu/m4rBeUYObbIjnRzQYDQv4zMaXXskjVDqSkmyh7Q==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "funding": {[m
[32m+[m[32m        "url": "https://github.com/sponsors/panva"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/electron-to-chromium": {[m
       "version": "1.5.478",[m
       "resolved": "https://registry.npmjs.org/electron-to-chromium/-/electron-to-chromium-1.5.478.tgz",[m
[36m@@ -4365,6 +4422,12 @@[m
         "url": "https://github.com/sponsors/sindresorhus"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/es-cookie": {[m
[32m+[m[32m      "version": "1.3.2",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/es-cookie/-/es-cookie-1.3.2.tgz",[m
[32m+[m[32m      "integrity": "sha512-UTlYYhXGLOy05P/vKVT2Ui7WtC7NiRzGtJyAKKn32g5Gvcjn7KAClLPWlipCtxIus934dFg9o9jXiBL0nP+t9Q==",[m
[32m+[m[32m      "license": "MIT"[m
[32m+[m[32m    },[m
     "node_modules/es-module-lexer": {[m
       "version": "2.3.2",[m
       "resolved": "https://registry.npmjs.org/es-module-lexer/-/es-module-lexer-2.3.2.tgz",[m
[36m@@ -4752,6 +4815,15 @@[m
         "url": "https://github.com/sponsors/sindresorhus"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/jose": {[m
[32m+[m[32m      "version": "6.2.18",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/jose/-/jose-6.2.18.tgz",[m
[32m+[m[32m      "integrity": "sha512-doV4thUwgkrycJH4yLeqwTGIIZphHl+pk7CPReuMIhYhncmgzdko85MaCG4YQFTxqMFr1/oEH32tZuKKovcDEg==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "funding": {[m
[32m+[m[32m        "url": "https://github.com/sponsors/panva"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/js-tokens": {[m
       "version": "10.0.0",[m
       "resolved": "https://registry.npmjs.org/js-tokens/-/js-tokens-10.0.0.tgz",[m
[36m@@ -5164,6 +5236,12 @@[m
       "license": "MIT",[m
       "optional": true[m
     },[m
[32m+[m[32m    "node_modules/lodash": {[m
[32m+[m[32m      "version": "4.18.1",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/lodash/-/lodash-4.18.1.tgz",[m
[32m+[m[32m      "integrity": "sha512-dMInicTPVE8d1e5otfwmmjlxkZoUpiVLwyeTdUsi/Caj/gfzzblBcCE5sRHV/AsjuCmxWrte2TNGSYuCeCq+0Q==",[m
[32m+[m[32m      "license": "MIT"[m
[32m+[m[32m    },[m
     "node_modules/log-symbols": {[m
       "version": "7.0.1",[m
       "resolved": "https://registry.npmjs.org/log-symbols/-/log-symbols-7.0.1.tgz",[m
[36m@@ -5418,6 +5496,15 @@[m
         "url": "https://github.com/fb55/nth-check?sponsor=1"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/oauth4webapi": {[m
[32m+[m[32m      "version": "3.8.9",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/oauth4webapi/-/oauth4webapi-3.8.9.tgz",[m
[32m+[m[32m      "integrity": "sha512-gyn4jpaxyYFm1epl3mwqc1sFShLjT9eq/63JW+Nvk286Lz6FC72pVv/SyhJHxo+sQiHEcjIHs4TtFKX/+Md07A==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "funding": {[m
[32m+[m[32m        "url": "https://github.com/sponsors/panva"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/obug": {[m
       "version": "2.2.1",[m
       "resolved": "https://registry.npmjs.org/obug/-/obug-2.2.1.tgz",[m
[36m@@ -5448,6 +5535,19 @@[m
         "url": "https://github.com/sponsors/sindresorhus"[m
       }[m
     },[m
[32m+[m[32m    "node_modules/openid-client": {[m
[32m+[m[32m      "version": "6.9.1",[m
[32m+[m[32m      "resolved": "https://registry.npmjs.org/openid-client/-/openid-client-6.9.1.tgz",[m
[32m+[m[32m      "integrity": "sha512-wysSRjtNRRpu1S/HCVaQ7LRPSNc42lhS1szB1SihVTcA2kAarpzKyvAd+sjFX41ky7iDblGerORC8ASwpt3zqA==",[m
[32m+[m[32m      "license": "MIT",[m
[32m+[m[32m      "dependencies": {[m
[32m+[m[32m        "jose": "^6.2.18",[m
[32m+[m[32m        "oauth4webapi": "^3.8.9"[m
[32m+[m[32m      },[m
[32m+[m[32m      "funding": {[m
[32m+[m[32m        "url": "https://github.com/sponsors/panva"[m
[32m+[m[32m      }[m
[32m+[m[32m    },[m
     "node_modules/ora": {[m
       "version": "9.4.1",[m
       "resolved": "https://registry.npmjs.org/ora/-/ora-9.4.1.tgz",[m
[1mdiff --git a/package.json b/package.json[m
[1mindex ff019b3..08eec84 100644[m
[1m--- a/package.json[m
[1m+++ b/package.json[m
[36m@@ -17,6 +17,7 @@[m
     "@angular/forms": "^22.2.0",[m
     "@angular/platform-browser": "^22.2.0",[m
     "@angular/router": "^22.2.0",[m
[32m+[m[32m    "@auth0/auth0-angular": "^2.16.0",[m
     "rxjs": "~7.8.0",[m
     "tslib": "^2.3.0"[m
   },[m
[36m@@ -29,4 +30,4 @@[m
     "typescript": "~6.0.2",[m
     "vitest": "^5.0.0"[m
   }[m
[31m-}[m
\ No newline at end of file[m
[32m+[m[32m}[m
[1mdiff --git a/src/app/app.config.ts b/src/app/app.config.ts[m
[1mindex 0742a0c..7c5d2d3 100644[m
[1m--- a/src/app/app.config.ts[m
[1m+++ b/src/app/app.config.ts[m
[36m@@ -1,11 +1,30 @@[m
[31m-[m
 import { ApplicationConfig } from '@angular/core';[m
[32m+[m[32mimport { provideHttpClient, withInterceptors } from '@angular/common/http';[m
 import { provideRouter } from '@angular/router';[m
[32m+[m[32mimport { authHttpInterceptorFn, provideAuth0 } from '@auth0/auth0-angular';[m
 [m
 import { routes } from './app.routes';[m
[32m+[m[32mimport { environment } from '../environments/environment';[m
[32m+[m
[32m+[m[32m// Acceso defensivo a window: la app es solo navegador hoy, pero si se habilita SSR[m
[32m+[m[32m// en el futuro, `window` no existirá en el servidor.[m
[32m+[m[32mconst redirectUri = typeof window !== 'undefined' ? window.location.origin : undefined;[m
 [m
 export const appConfig: ApplicationConfig = {[m
   providers: [[m
[31m-    provideRouter(routes)[m
[31m-  ][m
[32m+[m[32m    provideRouter(routes),[m
[32m+[m[32m    provideHttpClient(withInterceptors([authHttpInterceptorFn])),[m
[32m+[m[32m    provideAuth0({[m
[32m+[m[32m      domain: environment.auth0.domain,[m
[32m+[m[32m      clientId: environment.auth0.clientId,[m
[32m+[m[32m      authorizationParams: {[m
[32m+[m[32m        redirect_uri: redirectUri,[m
[32m+[m[32m        audience: environment.auth0.audience,[m
[32m+[m[32m      },[m
[32m+[m[32m      httpInterceptor: {[m
[32m+[m[32m        // Solo se adjunta el Access Token a nuestra API para evitar fugas a terceros.[m
[32m+[m[32m        allowedList: [{ uri: `${environment.apiBaseUrl}/*` }],[m
[32m+[m[32m      },[m
[32m+[m[32m    }),[m
[32m+[m[32m  ],[m
 };[m

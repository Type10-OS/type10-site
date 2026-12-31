# vendor

`three-0.185.1/` holds two files of [three.js](https://threejs.org) 0.185.1 and its MIT licence, unchanged from the npm package
`three@0.185.1` (`build/` and `LICENSE`). `three.module.min.js` loads `three.core.min.js`. Only `js/phone.js` uses them.
They need no updates: the site works with this version for good. Later releases no longer contain minified files.

SHA-256, compared by `check.py`:

```
8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc  three-0.185.1/LICENSE
05b2609338c76cd65daf74f3ac515bc9a5045e1b3b33edc07d8c9bd55250fa90  three-0.185.1/three.core.min.js
86bcee248b64f44bcfc23c331ae74619061957d59cab040171dcb6fb5900beb6  three-0.185.1/three.module.min.js
```

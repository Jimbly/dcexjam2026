const gb = require('glov-build');
const { pngRead, pngWrite } = require('./pngnative');

module.exports = function () {
  return {
    type: gb.SINGLE,
    func: function (job, done) {
      let file = job.getFile();
      let pngin;
      try {
        pngin = pngRead(file.contents, { bpp: 4 });
      } catch (err) {
        return void done(err);
      }
      job.depAdd('client/img/palette-index.png', function (err, palettefile) {
        if (err) {
          return void done(err);
        }
        let palette;
        try {
          palette = pngRead(palettefile.contents, { bpp: 4 });
        } catch (err) {
          return void done(err);
        }
        let logged = false;
        for (let ii = 0; ii < pngin.data.length;) {
          let r = pngin.data[ii];
          let g = pngin.data[ii+1];
          let b = pngin.data[ii+2];
          let idx = -1;
          for (let jj = 0; jj < palette.data.length / 4; jj++) {
            if (palette.data[jj*4] === r &&
              palette.data[jj*4+1] === g &&
              palette.data[jj*4+2] === b
            ) {
              idx = jj;
            }
          }
          if (idx === -1) {
            if (!logged) {
              // job.warn(`${file.relative}: found RGB ${r},${g},${b} not in palette` +
              //   ` at ${(ii/4)%pngin.width},${Math.floor((ii/4)/pngin.width)}`);
              logged = true;
            }
            pngin.data[ii++] = 255;
            pngin.data[ii++] = 0;
            pngin.data[ii++] = 255;
          } else {
            pngin.data[ii++] = idx;
            pngin.data[ii++] = idx;
            pngin.data[ii++] = idx;
          }
          ii++;
        }
        job.out({
          contents: pngWrite(pngin),
          relative: file.relative, // file.relative.replace('.png', '-index.png'),
        });
        done();
      });
    },
  };
};

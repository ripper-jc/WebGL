'use strict';

// Loads an image into a new texture and returns the texture at once,
// the image itself appears when the browser finishes downloading it.
function LoadTexture(url)
{
    let texture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, texture);

    // Until the image is loaded the texture is a single pixel,
    // in a normal map this color means "the normal is not changed"
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255]));

    // The texture is repeated along the surface
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let image = new Image();
    image.addEventListener('load', () => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // The first row of an image is the top one, but the first row of a texture is the bottom one
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

        // REPEAT and mipmaps need an image whose sides are powers of two
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
    image.src = url;

    return texture;
}

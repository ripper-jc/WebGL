'use strict';

/*
 * Variant 7: "Clover Knot" (Encyclopedia of Analytical Surfaces, p. 402)
 *
 *   x(u,v) = (R + a*cos(u/2)) * cos(u/3) + a*cos(u/3)*cos(v - PI)
 *   y(u,v) = (R + a*cos(u/2)) * sin(u/3) + a*sin(u/3)*cos(v - PI)
 *   z(u,v) = a + sin(u/2) + a*sin(v - PI)
 *
 *   0 <= u <= 12*PI,  0 <= v <= 2*PI
 */
const U_MAX = 12 * Math.PI;
const V_MAX = 2 * Math.PI;

function cloverKnotPoint(u, v, R, a) {
    // Distance from the z axis: centerline radius + offset along the generating circle
    const r = R + a * Math.cos(u / 2) + a * Math.cos(v - Math.PI);

    return [
        r * Math.cos(u / 3),
        r * Math.sin(u / 3),
        a + Math.sin(u / 2) + a * Math.sin(v - Math.PI)
    ];
}


// Constructor
// The wireframe is stored as two independent sets of polylines:
//   uPolylines - v is fixed, u changes (curves running along the knot)
//   vPolylines - u is fixed, v changes (circles around the tube)
// Each set is an array of polylines, each polyline is a flat array [x0,y0,z0, x1,y1,z1, ...].
function Model(name) {
    this.name = name;

    this.uPolylines = [];
    this.vPolylines = [];

    // One vertex buffer per set
    this.iVertexBufferU = gl.createBuffer();
    this.iVertexBufferV = gl.createBuffer();

    // uLines, vLines       - number of polylines in each set
    // uSegments, vSegments - number of straight segments in one U / one V polyline
    this.CreateSurfaceData = function(R, a, uLines, vLines, uSegments, vSegments) {
        this.uPolylines = [];
        this.vPolylines = [];

        // The surface is closed in both directions, so the line at the end of the
        // range would repeat the first one: "i < uLines", not "i <= uLines".
        for (let i = 0; i < uLines; i++) {
            const v = V_MAX * i / uLines;
            const polyline = [];
            for (let j = 0; j <= uSegments; j++) {
                polyline.push(...cloverKnotPoint(U_MAX * j / uSegments, v, R, a));
            }
            this.uPolylines.push(polyline);
        }

        for (let i = 0; i < vLines; i++) {
            const u = U_MAX * i / vLines;
            const polyline = [];
            for (let j = 0; j <= vSegments; j++) {
                polyline.push(...cloverKnotPoint(u, V_MAX * j / vSegments, R, a));
            }
            this.vPolylines.push(polyline);
        }

        this.BufferData(this.iVertexBufferU, this.uPolylines);
        this.BufferData(this.iVertexBufferV, this.vPolylines);
    }

    // Put all polylines of a set one after another into a single vertex buffer
    this.BufferData = function(buffer, polylines) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(polylines.flat()), gl.STATIC_DRAW);
    }

    // Draw every polyline of a set as a separate line strip
    this.DrawPolylines = function(buffer, polylines) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        let first = 0;
        for (const polyline of polylines) {
            const count = polyline.length / 3;
            gl.drawArrays(gl.LINE_STRIP, first, count);
            first += count;
        }
    }

    this.Draw = function() {
        gl.uniform4fv(shProgram.iColor, [1, 1, 0, 1]);      // U polylines - yellow
        this.DrawPolylines(this.iVertexBufferU, this.uPolylines);

        gl.uniform4fv(shProgram.iColor, [0, 0.8, 1, 1]);    // V polylines - light blue
        this.DrawPolylines(this.iVertexBufferV, this.vPolylines);
    }
}

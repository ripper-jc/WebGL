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
const R = 2;
const a = 0.5;
const U_MAX = 12 * Math.PI;
const V_MAX = 2 * Math.PI;

// How many times the textures are repeated along U and V.
// Whole numbers, otherwise a seam is visible where the surface closes.
const TEX_REPEAT_U = 8;
const TEX_REPEAT_V = 1;

// Point of the surface
function SurfacePoint(u, v) {
    // Distance from the z axis
    const r = R + a * Math.cos(u / 2) + a * Math.cos(v - Math.PI);

    return [
        r * Math.cos(u / 3),
        r * Math.sin(u / 3),
        a + Math.sin(u / 2) + a * Math.sin(v - Math.PI)
    ];
}

// Tangent vector along U: partial derivatives (dx/du, dy/du, dz/du), normalized
function SurfaceTangentU(u, v) {
    const r  = R + a * Math.cos(u / 2) + a * Math.cos(v - Math.PI);
    const ru = -a / 2 * Math.sin(u / 2);    // dr/du

    return m4.normalize([
        ru * Math.cos(u / 3) - r * Math.sin(u / 3) / 3,
        ru * Math.sin(u / 3) + r * Math.cos(u / 3) / 3,
        Math.cos(u / 2) / 2
    ]);
}

// Tangent vector along V: partial derivatives (dx/dv, dy/dv, dz/dv), normalized
function SurfaceTangentV(u, v) {
    const rv = -a * Math.sin(v - Math.PI);  // dr/dv

    return m4.normalize([
        rv * Math.cos(u / 3),
        rv * Math.sin(u / 3),
        a * Math.cos(v - Math.PI)
    ]);
}

// Analytic normal: cross product of the tangent vectors, normalized.
// This order of the operands makes the normal point outside the tube.
function SurfaceNormal(u, v) {
    return m4.normalize(m4.cross(SurfaceTangentU(u, v), SurfaceTangentV(u, v)));
}


// p - coordinates, t - texture coordinates
function Vertex(p, normal, tangent, t) {
    this.p = p;
    this.normal = normal;
    this.tangent = tangent;
    this.t = t;
}

// v0, v1, v2 - indices of vertices
function Triangle(v0, v1, v2) {
    this.v0 = v0;
    this.v1 = v1;
    this.v2 = v2;
}


// Constructor
function Model(name) {
    this.name = name;
    this.iVertexBuffer = gl.createBuffer();
    this.iNormalBuffer = gl.createBuffer();
    this.iTangentBuffer = gl.createBuffer();
    this.iTexCoordsBuffer = gl.createBuffer();
    this.iIndexBuffer = gl.createBuffer();
    this.count = 0;

    this.idTextureDiffuse  = null;
    this.idTextureSpecular = null;
    this.idTextureNormal   = null;

    this.BufferData = function(vertices, normals, tangents, texCoords, indices) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, tangents, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        this.count = indices.length;
    }

    this.Draw = function() {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureDiffuse);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureSpecular);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTangent, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTangent);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTexCoords, 2, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTexCoords);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    }
}


// Build the grid of uSteps x vSteps cells, two triangles per cell.
// Indices are 16-bit, so (uSteps+1)*(vSteps+1) must not exceed 65536.
function CreateSurfaceData(data, uSteps, vSteps) {
    let vertices = [];
    let triangles = [];

    for (let i = 0; i <= uSteps; i++) {
        const u = U_MAX * i / uSteps;
        for (let j = 0; j <= vSteps; j++) {
            const v = V_MAX * j / vSteps;
            const t = [TEX_REPEAT_U * i / uSteps, TEX_REPEAT_V * j / vSteps];
            vertices.push( new Vertex(SurfacePoint(u, v), SurfaceNormal(u, v), SurfaceTangentU(u, v), t) );
        }
    }

    // v3    v2
    //   o - o
    //   | / |        U goes to the right, V goes up
    //   o - o
    // v0    v1
    for (let i = 0; i < uSteps; i++) {
        for (let j = 0; j < vSteps; j++) {
            const v0ind = i * (vSteps + 1) + j;
            const v1ind = v0ind + (vSteps + 1);
            const v2ind = v1ind + 1;
            const v3ind = v0ind + 1;

            triangles.push( new Triangle(v0ind, v1ind, v2ind) );
            triangles.push( new Triangle(v0ind, v2ind, v3ind) );
        }
    }

    // Flat arrays for the GPU: x0,y0,z0, x1,y1,z1, ...
    data.verticesF32 = new Float32Array(vertices.length * 3);
    data.normalsF32  = new Float32Array(vertices.length * 3);
    data.tangentsF32 = new Float32Array(vertices.length * 3);
    data.texcoordsF32 = new Float32Array(vertices.length * 2);
    for (let i = 0; i < vertices.length; i++) {
        data.verticesF32.set(vertices[i].p, i * 3);
        data.normalsF32.set(vertices[i].normal, i * 3);
        data.tangentsF32.set(vertices[i].tangent, i * 3);
        data.texcoordsF32.set(vertices[i].t, i * 2);
    }

    data.indicesU16 = new Uint16Array(triangles.flatMap(t => [t.v0, t.v1, t.v2]));
}

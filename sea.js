// The title screen of KARAVORA, the same shader the game runs (WebGL 2 port).
export const VERT = `#version 300 es
precision highp float;
uniform float zaman;
const float GEMI_X = 411.0;
flat out vec3 gemi;

float dalga(float x, float z, float t) {
	float a = mix(2.0, 11.0, z), k = mix(0.115, 0.026, z), h = mix(0.7, 1.05, z);
	float s1 = 1.0 - abs(sin((x * k + t * h + z * 9.0) * 0.5 + 0.35 * sin(x * k * 0.31 + t * 0.3 + z * 4.0)));
	float s2 = 1.0 - abs(sin(x * k * 1.27 + t * h * 0.8 + z * 5.0));
	float s3 = sin(x * k * 0.23 - t * 0.35 + z * 17.0);
	return -a * (s1 * s1 * 1.35 + s2 * 0.42 + s3 * 0.55);
}
const float TABAN[7] = float[7](152.0, 157.0, 163.0, 171.0, 180.0, 191.0, 206.0);

void main() {
	vec2 v = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
	gl_Position = vec4(v, 0.0, 1.0);
	float x = GEMI_X;
	float z = 4.0 / 6.0;
	float yl = dalga(x - 34.0, z, zaman), yr = dalga(x + 34.0, z, zaman), ym = dalga(x, z, zaman);
	float y = TABAN[4] + (yl + yr + ym) / 3.0 - 4.0;
	float egim = atan(yr - yl, 68.0) * 1.15 + 0.035 * sin(zaman * 0.8);
	gemi = vec3(x, floor(y + 0.5), clamp(floor(egim * 57.2958 / 1.5 + 6.5), 0.0, 12.0));
}

`;
export const FRAG = `#version 300 es
precision highp float;
precision highp int;




uniform highp sampler2D logo_tex;
uniform highp sampler2D gemi_tex;
uniform float zaman;
uniform float bak;
uniform vec2 goz_yon;
uniform float goz_ac;
uniform float bebek;
uniform float simsek;
uniform float logo_gor;
uniform vec2 logo_yer;
uniform vec2 ay;
uniform vec4 kol[72];
uniform vec4 kol_kutu[4];
uniform bool yalniz;
uniform float yayil;
uniform float kal;
uniform vec2 yildirim[14];
uniform float yildirim_g;

const float AY_R = 37.0;
const vec2 GOZ = vec2(411.0, 284.0);
const float GEMI_X = 411.0;
flat in vec3 gemi;

float hs(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float gur(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return gur(p) * 0.53 + gur(p * 2.07 + 7.1) * 0.29 + gur(p * 4.3 + 3.7) * 0.18; }


float dalga(float x, float z, float t) {
	float a = mix(2.0, 11.0, z), k = mix(0.115, 0.026, z), h = mix(0.7, 1.05, z);
	float s1 = 1.0 - abs(sin((x * k + t * h + z * 9.0) * 0.5 + 0.35 * sin(x * k * 0.31 + t * 0.3 + z * 4.0)));
	float s2 = 1.0 - abs(sin(x * k * 1.27 + t * h * 0.8 + z * 5.0));
	float s3 = sin(x * k * 0.23 - t * 0.35 + z * 17.0);
	return -a * (s1 * s1 * 1.35 + s2 * 0.42 + s3 * 0.55);
}
const float TABAN[7] = float[7](152.0, 157.0, 163.0, 171.0, 180.0, 191.0, 206.0);

vec3 kemik(float s) {
	const vec3 R[6] = vec3[6](vec3(0.030, 0.026, 0.038), vec3(0.105, 0.092, 0.100), vec3(0.225, 0.190, 0.160), vec3(0.400, 0.340, 0.250), vec3(0.610, 0.535, 0.390), vec3(0.850, 0.775, 0.610));
	return R[int(clamp(s, 0.0, 5.0))];
}
vec3 derin(float s) {
	const vec3 R[6] = vec3[6](vec3(0.020, 0.028, 0.040), vec3(0.040, 0.072, 0.090), vec3(0.080, 0.135, 0.150), vec3(0.165, 0.235, 0.230), vec3(0.320, 0.390, 0.345), vec3(0.600, 0.630, 0.500));
	return R[int(clamp(s, 0.0, 5.0))];
}

float oy(float ton, float faz) {
	float c = abs(fract(faz) - 0.5) * 2.0;
	return floor(clamp(ton, 0.0, 1.0) * 4.6 + c * 1.25 - 0.1);
}

vec3 kollar(vec2 p) {
	vec3 en = vec3(99.0, 0.0, 0.0);
	for (int k = 0; k < 4; k++) {
		vec4 b = kol_kutu[k];
		if (p.x < b.x || p.y < b.y || p.x > b.z || p.y > b.w) { continue; }
		for (int i = k * 18; i < k * 18 + 17; i++) {
			vec4 A = kol[i], B = kol[i + 1];
			vec2 ab = B.xy - A.xy, ap = p - A.xy;
			float h = clamp(dot(ap, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
			float r = mix(A.z, B.z, h);
			float d = length(ap - ab * h) - r;
			if (d < en.x) { en = vec3(d, (ab.x * ap.y - ab.y * ap.x) / max(length(ab) * r, 0.01), mix(A.w, B.w, h) + float(k)); }
		}
	}
	return en;
}
float kol_ton(vec3 k, out float faz) {
	float s = fract(k.z) * 21.0;
	faz = s * 1.9 + k.y * k.y * 0.9;
	float ton = 0.50 - 0.42 * k.y * (mod(floor(k.z), 2.0) < 0.5 ? 1.0 : -1.0) - 0.25 * abs(k.y);
	return ton;
}
bool vantuz(vec3 k) {
	float yon = mod(floor(k.z), 2.0) < 0.5 ? 1.0 : -1.0;
	return abs(k.y * yon + 0.52) < 0.27 && fract(fract(k.z) * 21.0) < 0.52;
}

uniform vec4 kadraj;
const vec2 ODAK = vec2(407.0, 290.0);
out vec4 COLOR;
void main() {
	vec2 q0 = vec2(gl_FragCoord.x, kadraj.z - gl_FragCoord.y) + kadraj.xy;
	vec2 p = floor(ODAK + (q0 - ODAK) / kadraj.w) + 0.5;
	float t = zaman;
	float ks = -floor(bak * 1.5 + 0.5);
	vec3 col;

	vec2 g = p - vec2(ks, 0.0);
	vec2 da = g - ay;
	float ra = length(da);
	float dal = fbm(g * vec2(0.012, 0.026) + vec2(t * 0.020, 0.0));
	float isik = exp(-max(ra - AY_R, 0.0) / 95.0);
	float ton = 0.05 + 0.40 * isik * (0.75 + 0.25 * sin(ra * 0.09 - t * 0.7));
	float faz = mix(g.y / 4.0 + dal * 5.0, ra / 4.0 - t * 0.35, smoothstep(0.16, 0.42, isik));
	col = kemik(oy(ton + simsek * 0.35, faz) );
	if (yalniz) { col = vec3(0.0); }

	if (yildirim_g > 0.02) {
		float en = 99.0;
		for (int i = 0; i < 13; i++) {
			vec2 A = yildirim[i], ab = yildirim[i + 1] - A;
			float h = clamp(dot(g - A, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
			en = min(en, length(g - A - ab * h));
		}
		if (en < 1.0 * yildirim_g + 0.3) { col = kemik(5.0); }
		else if (en < 3.0) { col = kemik(0.0); }
	}

	if (ra < AY_R + 2.0) {
		vec2 m = da / AY_R;
		float kr = fbm(m * 2.6 + 11.0) * 0.6 + fbm(m * 6.0 + 4.0) * 0.4;
		float yuz = 0.96 - 0.42 * smoothstep(0.45, 0.60, kr) - 0.42 * smoothstep(0.2, 1.0, dot(m, vec2(0.62, 0.62)) + 0.25 * length(m));
		float cu = 9.0;
		for (int i = 0; i < 6; i++) { vec2 c = vec2(hs(vec2(float(i), 3.0)), hs(vec2(float(i), 8.0))) * 1.3 - 0.65; cu = min(cu, abs(length(m - c) - 0.07 - 0.12 * hs(vec2(float(i), 5.0)))); }
		yuz -= 0.26 * (1.0 - smoothstep(0.02, 0.06, cu));
		col = ra < AY_R ? kemik(clamp(oy(yuz, (m.y + 0.35 * m.x * m.x) * 12.0), 1.0, 5.0)) : kemik(0.0);
	}

	for (int i = 0; i < (yalniz ? 0 : 2); i++) {
		float fi = float(i);
		vec2 q = g * vec2(0.0115 + fi * 0.004, 0.030) + vec2(t * (0.018 + 0.016 * fi) + fi * 31.0, fi * 5.0);
		float ust = 112.0 + fi * 16.0 - 62.0 * (fbm(vec2(q.x, fi * 9.0)) - 0.32) - 10.0 * abs(sin(q.x * 9.0 + fbm(q * 2.0) * 4.0));
		float d = g.y - ust;
		if (d > 0.0) {
			float kiv = fbm(q * 3.0 + vec2(0.0, -t * 0.02));
			float T = 0.09 + 0.50 * exp(-d / 8.0) * (0.25 + isik) + 0.16 * isik * kiv - 0.05 * fi;
			col = d < 1.2 ? kemik(0.0) : kemik(oy(T + simsek * 0.45, d / 4.2 + kiv * 3.2));
		}
	}

	vec2 lp = p - logo_yer;
	if (logo_gor > 0.0 && lp.x > 3.0 && lp.y > 0.0 && lp.x < 537.0 && lp.y < 112.0) {
		ivec2 li = ivec2(lp);
		vec4 L = texelFetch(logo_tex, li, 0);
		if (L.a > 0.5) {
			vec2 n = (L.gb - 0.5) * 2.0;
			vec2 y2 = normalize(ay - p + vec2(0.0, -34.0));
			float uz = length(ay - p);
			float b = dot(n, y2);
			float dalg = 0.10 * sin(uz * 0.055 - t * 1.6);
			float T = 0.70 + 0.55 * b - 0.0010 * uz + dalg - 0.22 * smoothstep(0.35, 1.0, lp.y / 80.0) + simsek * 0.4;
			float s = oy(T, lp.y / 3.0 + n.x * 0.5);
			if (L.r > 0.55 && b > -0.3) { s = max(s, 3.0); }
			if (b > 0.55 && L.r < 0.7) { s = 5.0; }
			col = kemik(max(s, 1.0));
		} else {
			float ko = 0.0;
			for (int dy = -2; dy <= 2; dy++) { for (int dx = -2; dx <= 2; dx++) { ko = max(ko, texelFetch(logo_tex, clamp(li + ivec2(dx, dy), ivec2(0), ivec2(539, 111)), 0).a); } }
			ko = max(ko, texelFetch(logo_tex, clamp(li - ivec2(sign(ay.x - p.x) > 0.0 ? -3 : 3, 3), ivec2(0), ivec2(539, 111)), 0).a);
			if (ko > 0.5) { col = kemik(0.0); }
		}
	}
	if (yalniz) {
		float sin_ = hs(floor(p)) * 26.0;
		COLOR = vec4(col * (ra + sin_ < yayil ? 1.0 : (ra + sin_ < yayil + 22.0 ? 0.35 : 0.0)) * floor(kal * 6.0 + 0.5) / 6.0, 1.0);
	} else {

	{
		vec2 q = p * vec2(0.017, 0.03) + vec2(t * 0.045, 40.0);
		float ust = 126.0 - 34.0 * (fbm(vec2(q.x, 2.0)) - 0.35) - 7.0 * abs(sin(q.x * 8.0 + fbm(q * 2.0) * 5.0));
		float d = p.y - ust;
		if (d > 0.0) {
			float kiv = fbm(q * 3.0);
			float T = 0.07 + 0.42 * exp(-d / 6.0) * (0.25 + isik) + 0.16 * isik * kiv;
			col = d < 1.2 ? kemik(0.0) : kemik(oy(T + simsek * 0.4, d / 4.0 + kiv * 3.0));
		}
	}
	vec3 K = p.y > 60.0 ? kollar(p) : vec3(99.0);

	for (int i = 0; i < 7; i++) {
		float z = float(i) / 6.0;
		float kay = -floor(bak * (1.0 + 6.0 * z) + 0.5);
		if (i == 4) {
			if (K.x < 0.0) {
				float f;
				float T = kol_ton(K, f);
				float s = min(oy(T * 0.95 + simsek * 0.3, f), 4.0);
				if (vantuz(K)) { s = 5.0; }
				col = kemik(s);
			} else if (K.x < 1.4) { col = kemik(0.0); }
			vec2 G = p - vec2(gemi.x + kay, gemi.y) + vec2(70.0, 100.0);
			if (G.x > 0.0 && G.y > 0.0 && G.x < 140.0 && G.y < 120.0) {
				vec4 c = texelFetch(gemi_tex, ivec2(G) + ivec2(int(gemi.z) * 140, 0), 0);
				if (c.a > 0.5) {
					if (c.g > 0.5) { col = vec3(1.0, 0.27, 0.13) * (0.85 + 0.15 * sin(t * 9.0) * sin(t * 5.3)); }
					else { col = kemik(c.r < 0.03 ? 0.0 : oy(c.r * 1.0 + 0.06 + simsek * 0.2, G.y / 3.0 + 0.10 * G.x)); }
				}
			}
			float kf = length(p - vec2(gemi.x + kay + 57.0, gemi.y - 34.0 + (gemi.z - 6.0) * 1.5));
			col += vec3(0.42, 0.07, 0.02) * floor(max(0.0, 1.0 - kf / 17.0) * 4.0) / 4.0;
		}
		float x = p.x - kay;
		float ys = TABAN[i] + dalga(x, z, t);
		float d = p.y - ys;
		if (d < 0.0) { continue; }
		float eg = (dalga(x + 2.0, z, t) - dalga(x - 2.0, z, t)) * 0.25;
		float yan = clamp((ay.x - p.x) / 70.0, -1.0, 1.0);
		float yol = exp(-pow((p.x - ay.x) / mix(26.0, 74.0, z), 2.0));
		float tepe = smoothstep(0.25, 0.95, -(ys - TABAN[i]) / mix(3.0, 17.0, z));
		float akis = x + d * (1.1 + 2.0 * eg);
		float T = 0.13 + 0.50 * clamp(-eg * yan * 1.8, -0.4, 1.0) * (0.45 + 0.55 * exp(-abs(p.x - ay.x) / 190.0)) + 0.16 * tepe * exp(-d / mix(2.0, 9.0, z));
		T += 0.50 * yol * (0.25 + 0.75 * gur(vec2(akis * 0.09, d * 0.35 - t * 1.4 + z * 20.0)));
		T -= 0.10 * (1.0 - tepe) * exp(-d / 5.0) + 0.010 * d * z;
		float s = oy(T + simsek * 0.4, d / mix(2.6, 4.0, z) + 0.8 * gur(vec2(akis * 0.05 + t * 0.3, z * 9.0)) + eg * 2.0);

		float kop = gur(vec2(akis * 0.13 + t * 0.5, z * 13.0)) * 0.6 + gur(vec2(akis * 0.45, z * 7.0 + d * 0.10)) * 0.4;
		float kb = (tepe * 1.25 + kop - 1.10) * mix(6.0, 22.0, z);
		if (d < 1.0) { s = tepe + 0.5 * yol + kop * 0.5 > 0.85 ? 5.0 : 2.0; }
		else if (d < kb) { float lif = gur(vec2(akis * 0.50, d * 0.20 + z * 3.0)); s = lif > 0.40 + 0.35 * d / kb ? (d < kb * 0.30 ? 5.0 : 4.0) : (lif > 0.27 ? 2.0 : 0.0); }
		else if (d < max(kb, 1.0) + 1.0) { s = 0.0; }
		col = kemik(s);

		float kes = 7.0 + 3.0 * z + 5.0 * gur(vec2(x * 0.045 - t * 0.2, 4.0));
		if (i == 6 && d > kes) {
			float dd = d - kes;
			vec2 u = vec2(x, p.y);
			vec2 o = u - GOZ - vec2(0.0, 2.0 * sin(t * 0.55));
			float nef = 1.0 + 0.018 * sin(t * 0.55);
			float ak = fbm(u * vec2(0.012, 0.03) + vec2(t * 0.03, 0.0));
			float isn = max(0.0, sin(u.x * 0.055 + u.y * 0.022 + t * 0.22) * sin(u.x * 0.021 - t * 0.13 + 2.0)) * exp(-dd / 48.0);
			float TT = 0.13 * exp(-dd / 22.0) + 0.30 * isn + 0.05 * ak;
			float ff = u.y / 4.0 + ak * 4.0;

			vec2 e = o / vec2(205.0, 98.0) / nef - vec2(0.10, 0.10);
			float gv = length(e) + 0.10 * (fbm(vec2(atan(e.y, e.x) * 2.2, 3.0)) - 0.5);

			float en = 66.0;
			float xx = o.x / en;
			float ac = goz_ac;
			float yay = max(0.0, 1.0 - xx * xx);
			float ust = -29.0 * pow(yay, 0.75) * ac + 5.0 * xx, alt = 21.0 * pow(yay, 0.85) * ac + 5.0 * xx + 1.0;
			float kapak = length(o * vec2(0.62, 1.15) - vec2(0.0, 3.0 * xx));
			if (gv < 1.0) {
				float kir = kapak / 5.2 + 1.5 * fbm(o * 0.035 + 5.0);
				TT = 0.11 + 0.30 * exp(-abs(kapak - 44.0) / 16.0) * (0.55 + 0.45 * smoothstep(40.0, -40.0, o.y)) + 0.10 * (1.0 - gv) + 0.35 * isn;
				TT *= smoothstep(1.0, 0.80, gv) * 0.75 + 0.25;
				TT -= 0.10 * smoothstep(0.5, 0.62, fbm(o * 0.06 + 9.0));
				ff = kir;
				if (gv > 0.985) { TT = 0.42 * smoothstep(0.4, -0.8, e.y); ff = 0.5; }
			}
			if (K.x < 0.0 && gv > 0.80) {
				float f2;
				float kk = smoothstep(0.80, 0.97, gv); TT = mix(TT, kol_ton(K, f2) * 0.46, kk);
				ff = f2;
				if (vantuz(K)) { TT = 0.55 * kk; }
			} else if (K.x < 1.4 && gv > 0.92) { TT = 0.0; ff = 0.5; }
			col = derin(oy(TT + simsek * 0.12, ff));
			if (gv < 1.0 && abs(xx) < 1.0) {
				float dk = max(ust - o.y, o.y - alt);
				if (dk < 0.0) {
					vec2 b2 = o - goz_yon;
					float r = length(b2);
					float ac2 = atan(b2.y, b2.x);
					float go = smoothstep(-1.0, -11.0, o.y - ust - 14.0);
					if (r < 27.0) {
						float lif = 0.5 + 0.5 * sin(ac2 * 34.0 + 3.0 * gur(vec2(ac2 * 5.0, r * 0.12)));
						float I = 0.42 + 0.50 * lif * smoothstep(6.0, 22.0, r) - 0.55 * go + 0.28 * smoothstep(-10.0, 22.0, b2.y);
						I -= 0.9 * smoothstep(24.0, 27.0, r);
						vec3 I0 = vec3(0.13, 0.015, 0.025), I1 = vec3(0.42, 0.045, 0.035), I2 = vec3(0.80, 0.13, 0.06), I3 = vec3(0.95, 0.42, 0.15);
						col = I < 0.12 ? I0 : (I < 0.45 ? I1 : (I < 0.82 ? I2 : I3));
						float be = length(b2 / vec2(mix(3.0, 11.0, bebek), 21.0));
						if (be < 1.0) { col = vec3(0.016, 0.010, 0.020); }
						else if (be < 1.22) { col = I3 * 0.95; }
						if (length(b2 - vec2(9.0, -10.0)) < 3.3 || length(b2 - vec2(4.5, -4.5)) < 1.3) { col = vec3(1.0, 0.93, 0.78); }
					} else {
						float da2 = sin(ac2 * 9.0 + 5.0 * gur(o * 0.10)) ;
						col = kemik(clamp(oy(0.50 - 0.006 * abs(o.x) - 0.45 * go - 0.20 * step(0.86, da2), r / 4.0), 1.0, 4.0));
						if (da2 > 0.93 && r > 32.0) { col = vec3(0.45, 0.06, 0.05); }
					}
					if (dk > -1.6) { col = vec3(0.016, 0.014, 0.024); }
				} else if (dk < 2.6) { col = derin(o.y < 3.0 ? 4.0 : 3.0); }
				else if (dk < 4.2) { col = derin(0.0); }
			}

			for (int j = 0; j < 9; j++) {
				float fj = float(j);
				float yb = 1.0 - fract(t * (0.035 + 0.02 * hs(vec2(fj, 1.0))) + hs(vec2(fj, 2.0)));
				vec2 bp = vec2(mix(250.0, 610.0, hs(vec2(fj, 3.0))) + 4.0 * sin(t * 1.3 + fj * 2.0), 222.0 + yb * 140.0);
				float br = length(u - floor(bp)) - (1.4 + 1.6 * hs(vec2(fj, 6.0)));
				if (abs(br) < 0.6) { col = derin(4.0); }
			}

			float sol = smoothstep(235.0, 120.0, p.x) * smoothstep(0.0, 14.0, dd);
			col = mix(col, derin(0.0), sol * 0.60);
			if (dd < 1.0) { col = kemik(4.0); } else if (dd < 2.0) { col = derin(0.0); }
		}
	}

	if (p.y < 206.0) {
		vec2 y3 = vec2(p.x + p.y * 0.36, p.y);
		float kol2 = floor(y3.x / 5.0);
		float hz = 230.0 + 120.0 * hs(vec2(kol2, 1.0));
		float yy = fract((y3.y - t * hz) / 170.0 + hs(vec2(kol2, 7.0)));
		if (yy < 0.07 && floor(mod(y3.x, 5.0)) == 2.0 && hs(vec2(kol2, 9.0)) < 0.5) { col = mix(col, kemik(4.0), 0.34); }
	}
	COLOR = vec4(col, 1.0);
	}
}
`;

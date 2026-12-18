// Offline artwork. A ray cast through a pair of bevelled optical glass prisms
// cut from the Compounder wordmark, in an illuminated seamless studio.
// Run in league/ with an existing cache/ directory.
// g++ -std=c++17 -O3 -ffast-math -march=native -fopenmp tools/optic.cpp -o cache/optic
// cache/optic > cache/mark.pam
// magick cache/mark.pam -quality 93 -define webp:method=6 assets/compounder.webp
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
struct V {
  double x = 0, y = 0, z = 0;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(double b) const { return {x * b, y * b, z * b}; }
  V operator*(V b) const { return {x * b.x, y * b.y, z * b.z}; }
  double dot(V b) const { return x * b.x + y * b.y + z * b.z; }
  double mag() const { return sqrt(dot(*this)); }
  V unit() const { return *this * (1. / max(1e-12, mag())); }
  V cross(V b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
  V left() const { return {-y, x, 0}; }
};
using C = V;
double sq(double a) { return a * a; }
double sat(double a) { return clamp(a, 0., 1.); }
double step(double a, double b, double q) {
  double t = sat((q - a) / (b - a));
  return t * t * (3 - 2 * t);
}
C white{1, 1, 1};
C mix(C a, C b, double f) { return a * (1 - f) + b * f; }
double prop(const char* name, double fallback) { return getenv(name) ? atof(getenv(name)) : fallback; }
const double zsize = prop("DEPTH", 3.1), corner = prop("CORNER", 1.42), bevel = prop("BEVEL", 1.24),
             bulge = prop("BULGE", .135);
struct Edge {
  V a, d;
  double len;
};
struct Outline {
  vector<Edge> edges;
  Outline(vector<V> pts) {
    int n = pts.size();
    vector<V> v;
    for (auto& p : pts) {
      p.x -= 16;
      p.y = 14 - p.y;
    }
    // The SVG path runs clockwise. Inset before rounding to retain original dimensions.
    for (int i = 0; i < n; i++) {
      V a = (pts[i] - pts[(i + n - 1) % n]).unit(), b = (pts[(i + 1) % n] - pts[i]).unit();
      v.push_back(pts[i] - (a + b).left() * (corner / (1 + a.dot(b))));
    }
    for (int i = 0; i < n; i++) {
      V d = v[(i + 1) % n] - v[i];
      edges.push_back({v[i], d, 1. / d.dot(d)});
    }
  }
  double sdf(V q) const {
    q.z = 0;
    double dist = 1e6;
    bool in = false;
    for (auto& e : edges) {
      V v = q - e.a, r = v - e.d * sat(v.dot(e.d) * e.len);
      dist = min(dist, r.dot(r));
      if ((v.y >= 0) != (v.y >= e.d.y) && ((v.x * e.d.y < v.y * e.d.x) == (e.d.y > 0))) in = !in;
    }
    return (in ? -1 : 1) * sqrt(dist) - corner;
  }
};
const Outline a({{.5, 17}, {10, 1}, {31.5, 1}, {27.9, 7.2}, {13.8, 7.2}, {5, 22.4}}), b({{6.5, 25},
                                                                                         {15.3, 10},
                                                                                         {26.3, 10},
                                                                                         {22.7, 16.2},
                                                                                         {18.7, 16.2},
                                                                                         {16, 20.8},
                                                                                         {27, 20.8},
                                                                                         {23.3, 27},
                                                                                         {7.8, 27}});
double field(V p) {
  double q = min(a.sdf(p), b.sdf(p));
  double u = q + bevel, v = abs(p.z) - zsize + bevel + bulge * sq(max(0., 1 + min(0., q) / 3)) +
                            .00035 * (sq(p.x) + sq(p.y));
  return min(max(u, v), 0.) + sqrt(sq(max(0., u)) + sq(max(0., v))) - bevel;
}
V normal(V p) {
  V x{.0004}, y{0, .0004}, z{0, 0, .0004};
  return V{field(p + x) - field(p - x), field(p + y) - field(p - y), field(p + z) - field(p - z)}.unit();
}
const V cam = V{prop("X", -.4), prop("Y", .55), 1}.unit(), axis = V{0, 1, 0}.cross(cam).unit(),
        perp = cam.cross(axis);
const double ang = prop("TURN", -.02);
const V dx = axis * cos(ang) + perp * (-sin(ang)), dy = axis * sin(ang) + perp * cos(ang);
const double density = prop("DENSITY", 1.06), light = prop("LIGHT", 1.);
const V ink{.004, .265, .45};
const double ior = prop("IOR", 1.49);
C studio(V p, V d) {
  // Large softboxes and black flags arranged around a white cyclorama.
  V w = p + d * 44.;
  double x = w.dot(dx) / 44., y = w.dot(dy) / 44., z = w.dot(cam) / 44.;
  C sky = C{1.13, .935, .82} * (1.05 + .36 * y);
  double angle = x - .55 * y;
  if (z < 0) {
    sky = mix({1.2, .24, .12}, {1.65, 1.48, 1.43}, step(-.54, .18, y - .38 * x));
    sky = sky * (1. - .38 * step(.55, 1.15, angle));
    sky = sky + white * (.9 * step(-.32, .02, angle) * step(.29, .12, angle));
    sky = sky + white * (step(.25, .54, y - .5 * x) * .6);
    sky = sky * (1 - .90 * step(.57, .64, -x + .25 * y));
    sky = sky * (1 - .91 * step(.83, .88, x + .7 * y));
  } else {
    sky = sky * (.05 + .32 * step(-.1, .35, y));
    sky = sky * (1 - .93 * step(.05, .12, x - .26 * y));
    sky = sky + white * (1.8 * step(.58, .67, x - .32 * y));
    sky = sky + white * (1.2 * step(-.77, -.81, x + .1 * y));
  }
  auto strip = [](double at, double wd, double blur) { return step(wd + blur, wd - blur, abs(at)); };
  const double key = x - .65 * y;
  double glare = 0;
  glare += strip(key + .83, .09, .075) * step(.02, .3, z) * 8.;
  glare += strip(key + .64, .014, .006) * step(.02, .3, z) * 8.;
  glare += strip(x + .38 * y - .75, .07, .055) * step(-.3, .1, z) * 10.;
  glare += strip(y - .18 * x - .69, .075, .056) * step(-.4, .13, z) * 16.;
  glare += strip(y - .18 * x - .575, .01, .01) * step(-.2, .125, z) * 7.;
  glare += strip(y - .3 * x + .71, .043, .01) * step(.0, .2, z) * 8.;
  glare += strip(z - .06, .033, .009) * 9.;
  glare += strip(y - .58 * x - .19, .03, .027) * step(-.37, -.56, z) * 1.25;
  glare += strip(y + .35 * x + .24, .13, .105) * step(.55, .92, z) * 1.45;
  return sky + white * (glare * light);
}
bool intersect(V p, V d, bool inside, V& dest) {
  double t = 0;
  if (!inside && abs(p.z) > zsize + .02) {
    if (p.z * d.z >= 0) return false;
    t = (copysign(zsize + .02, p.z) - p.z) / d.z;
  }
  for (int s = 0; s < 82; s++) {
    V k = p + d * t;
    if (abs(k.x) > 16.2 || abs(k.y) > 13.9 || abs(k.z) > zsize + .04) return false;
    double e = field(k) * (inside ? -1. : 1.);
    if (e < .00028) {
      dest = k;
      return true;
    }
    t += e * .965;
  }
  return false;
}
C trace(V p, V d, bool inside, int depth, double weight, bool* hit = nullptr) {
  if (depth > 18 || weight < .0018) return {};
  V q;
  if (!intersect(p, d, inside, q)) return inside ? C{} : studio(p, d);
  if (hit) *hit = true;
  V n = normal(q) * (inside ? -1. : 1.);
  double c = -n.dot(d);
  if (c <= 0) return {};
  double eta = inside ? ior : 1. / ior, k = 1 - eta * eta * (1 - c * c);
  C filter = white;
  if (inside) {
    double r = (p - q).mag() * density;
    filter = {exp(-ink.x * r), exp(-ink.y * r), exp(-ink.z * r)};
  }
  double f = 1.;
  C col;
  if (k > 0) {
    double t = sqrt(k);
    f = .5 * (sq((eta * c - t) / (eta * c + t)) + sq((eta * t - c) / (eta * t + c)));
    V trans = d * eta + n * (eta * c - t);
    col = trace(q - n * .0011, trans, !inside, depth + 1, weight * (1 - f)) * (1 - f);
  }
  V refl = d + n * (2. * c);
  col = col + trace(q + n * .0011, refl, inside, depth + 1, weight * f) * f;
  return col * filter;
}
double tonemap(double v) {
  v = max(v, 0.);
  v = v < .8 ? v : 1. - .2 * exp(-5. * (v - .8));
  return pow(v, .454545);
}
int main(int argc, char** argv) {
  if (argc != 1 && argc != 4) {
    fprintf(stderr, "Pass width, height and samples per axis or omit all three.\n");
    return 2;
  }
  int w = argc == 4 ? atoi(argv[1]) : 1240, h = argc == 4 ? atoi(argv[2]) : 1120,
      n = argc == 4 ? atoi(argv[3]) : 5;
  if (w < 1 || h < 1 || n < 1 || n > 16 || w > 4096 || h > 4096) return 2;
  double frame = prop("FRAME", 31.5), dist = prop("DIST", 94.), offset = prop("OFFSET", .18),
         ofsX = prop("OFFX", -.26);
  vector<unsigned char> im(w * h * 4);
#pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < h; j++)
    for (int i = 0; i < w; i++) {
      int count = 0;
      C colour;
      for (int sx = 0; sx < n; sx++)
        for (int sy = 0; sy < n; sy++) {
          V point = dx * (frame * ((i + (sx + .5) / n) / w - .5) + ofsX) +
                    dy * (frame * (h * .5 - j - (sy + .5) / n) / w + offset);
          V origin = cam * dist, d = (point - origin).unit();
          bool hit = false;
          C s = trace(origin, d, false, 0, 1., &hit);
          if (hit) {
            count++;
            colour = colour + C{tonemap(s.x), tonemap(s.y), tonemap(s.z)};
          }
        }
      if (count) {
        auto out = im.data() + 4 * (i + j * w);
        out[0] = round(colour.x * 255 / count);
        out[1] = round(colour.y * 255 / count);
        out[2] = round(colour.z * 255 / count);
        out[3] = round(255. * count / n / n);
      }
    }
  printf("P7\nWIDTH %i\nHEIGHT %i\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", w, h);
  fwrite(im.data(), 1, im.size(), stdout);
}

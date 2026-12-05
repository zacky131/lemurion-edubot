"""Copy an RViz config sized to the virtual screen, with no side panels (3D view only)."""
import sys, yaml
src, dst, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
c = yaml.safe_load(open(src))
c['Panels'] = []
g = c.setdefault('Window Geometry', {})
for k in list(g):
    if isinstance(g[k], dict) or k == 'QMainWindow State':
        g.pop(k)
g.update({'Width': w, 'Height': h, 'X': 0, 'Y': 0})
# Image displays live in a dock: drop them, the video shows the camera elsewhere
disp = c['Visualization Manager']['Displays']
c['Visualization Manager']['Displays'] = [d for d in disp if d.get('Class') != 'rviz_default_plugins/Image']
if len(sys.argv) > 5:  # "scale,x,y" for a TopDownOrtho view
    sc, x, y = (float(v) for v in sys.argv[5].split(','))
    v = c['Visualization Manager']['Views']['Current']
    v.update({'Scale': sc, 'X': x, 'Y': y})
yaml.safe_dump(c, open(dst, 'w'), sort_keys=False)

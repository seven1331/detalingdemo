(() => {
  const mesh = [];
  const face = (points, color, zone, seam = false) => mesh.push({ points, color, zone, seam });
  const graphite = [91, 101, 117];
  const glass = [28, 42, 59];
  const rubber = [22, 25, 30];
  const silver = [152, 165, 181];
  const blue = [78, 114, 255];

  // Cross sections follow the sill, shoulder and hood from tail to nose.
  const sections = [
    [-2.32, .76, .59], [-2.14, 1.01, .83], [-1.59, 1.05, .91],
    [-.83, .96, .88], [.57, .96, .86], [1.32, 1.04, .85],
    [1.87, 1.04, .80], [2.28, .86, .63]
  ];
  const profile = ([z, w, h]) => [
    [-w * .89, .30, z], [-w, .48, z], [-w, h - .11, z], [-w * .84, h, z],
    [0, h + .035, z], [w * .84, h, z], [w, h - .11, z],
    [w, .48, z], [w * .89, .30, z]
  ];
  const rings = sections.map(profile);
  for (let i = 1; i < rings.length; i++) {
    for (let edge = 0; edge < 8; edge++) {
      const sill = edge === 0 || edge === 7;
      const zone = i >= 5 ? 'front' : sill && i === 4 ? 'risk' : 'body';
      face([rings[i-1][edge], rings[i][edge], rings[i][edge+1], rings[i-1][edge+1]], graphite, zone, true);
    }
  }
  face(rings[0], graphite, 'body');
  face(rings.at(-1), graphite, 'front');

  const canopy = [
    [-1.62, .68, .96], [-.91, .69, 1.36], [-.56, .65, 1.47],
    [.22, .61, 1.43], [.91, .71, .92]
  ].map(([z, w, h]) => [[-w-.10,.92,z],[-w,h,z],[w,h,z],[w+.10,.92,z]]);
  for (let i = 1; i < canopy.length; i++) {
    for (let edge = 0; edge < 3; edge++) {
      const roof = edge === 1 && (i === 2 || i === 3);
      face([canopy[i-1][edge],canopy[i][edge],canopy[i][edge+1],canopy[i-1][edge+1]], roof ? graphite : glass, roof ? 'body' : null, true);
    }
  }

  for (const side of [-1, 1]) {
    const x = t => t * side;
    face([[x(.79),.91,.73],[x(1.09),.94,.69],[x(1.25),.94,.53],[x(1.11),.88,.43],[x(.85),.86,.52]], graphite, 'front', true);
    face([[x(.97),.88,-.53],[x(.98),.88,-.28],[x(.98),.83,-.28],[x(.97),.83,-.53]], silver, 'risk');
    face([[x(.54),.830,1.58],[x(.88),.803,1.62],[x(.89),.782,1.91],[x(.66),.789,1.99]], [199,223,246], null, true);
    face([[x(.17),.68,-2.323],[x(.73),.61,-2.323],[x(.73),.56,-2.323],[x(.17),.63,-2.323]], [209,49,72]);
    for (const z of [-1.49, 1.48]) wheel(side, z);
  }
  face([[-.44,.720,-2.21],[.44,.720,-2.21],[.43,.67,-2.29],[-.43,.67,-2.29]], graphite, 'risk', true);

  function wheel(side, z) {
    const count = 24;
    const ring = (x, radius) => Array.from({length:count}, (_, i) => {
      const angle = i * Math.PI * 2 / count;
      return [side*x, .37 + Math.cos(angle)*radius, z + Math.sin(angle)*radius];
    });
    const outside = ring(1.085,.37), inside = ring(.82,.37), rim = ring(1.088,.253), hub = ring(1.092,.07);
    face(inside, rubber);
    face(rim, [39,45,54]);
    for (let i = 0; i < count; i++) {
      const j = (i+1)%count;
      face([inside[i],outside[i],outside[j],inside[j]], rubber);
      face([outside[i],rim[i],rim[j],outside[j]], rubber);
      if (i%4 === 0) face([hub[i],rim[i],rim[j],hub[j]], silver);
    }
    face(hub, silver);
  }

  window.mountFilmViewer = container => {
    const canvas = container.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    let yaw = -.66, pitch = .56, drag, coverage = [];
    let frame = 0;
    const queue = () => { if (!frame) frame = requestAnimationFrame(draw); };

    function draw() {
      frame = 0;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth; canvas.height = pixelHeight;
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.clearRect(0,0,width,height);
      const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
      const scale = Math.min(width * .18, height * .21);
      const transform = ([x,y,z]) => {
        const across = x * cy - z * sy;
        const forward = x * sy + z * cy;
        const above = (y-.58)*cp - forward*sp;
        const depth = forward*cp + (y-.58)*sp;
        const perspective = 9/(9-depth);
        return [width*.5+across*scale*perspective,height*.50-above*scale*perspective,depth];
      };
      function polygon(points) {
        ctx.beginPath();
        points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.closePath();
      }
      const floor = Array.from({length:32}, (_, i) => {
        const angle=i*Math.PI/16;
        return transform([1.48*Math.cos(angle),.012,2.68*Math.sin(angle)]);
      });
      polygon(floor);
      ctx.fillStyle = '#090c1477';
      ctx.shadowColor = '#05070c';
      ctx.shadowBlur = 24;
      ctx.fill();
      ctx.shadowBlur = 0;

      mesh.map(item => {
        const points = item.points.map(transform);
        return { ...item, points, depth: points.reduce((sum,p)=>sum+p[2],0)/points.length };
      }).sort((a,b)=>a.depth-b.depth).forEach(item => {
        const [a,b,c] = item.points;
        const ux=b[0]-a[0], uy=b[1]-a[1], uz=(b[2]-a[2])*scale;
        const vx=c[0]-a[0], vy=c[1]-a[1], vz=(c[2]-a[2])*scale;
        const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
        const light=.64+.46*Math.abs((nx*.28-ny*.73+nz*.62)/(Math.hypot(nx,ny,nz)||1));
        const active=coverage.includes(item.zone);
        const color=active?blue:item.color;
        polygon(item.points);
        ctx.fillStyle='rgb('+color.map(v=>Math.min(255,Math.round(v*light))).join(',')+')';
        ctx.fill();
        if (item.seam) {
          ctx.strokeStyle=active?'#aabaff75':'#b8c5d638';
          ctx.lineWidth=.85;
          ctx.stroke();
        }
      });
    }

    function rotate(dx,dy) {
      yaw += dx;
      pitch = Math.max(.19,Math.min(1.47,pitch+dy));
      queue();
    }
    canvas.addEventListener('pointerdown', event => {
      if (drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      rotate((event.clientX-drag.x)*.012,(event.clientY-drag.y)*.009);
      drag.x=event.clientX;drag.y=event.clientY;
    });
    canvas.addEventListener('lostpointercapture', () => { drag=undefined; });
    canvas.addEventListener('keydown', event => {
      const delta={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]}[event.key];
      if (!delta) return;
      event.preventDefault();
      rotate(...delta);
    });
    container.querySelectorAll('[data-orbit]').forEach(button => button.addEventListener('click', () => {
      if (button.dataset.orbit === 'reset') { yaw=-.66; pitch=.56; queue(); }
      else rotate(button.dataset.orbit === 'left' ? -.32 : .32,0);
    }));
    const setCoverage = zones => { coverage = zones; queue(); };
    container.addEventListener('film-coverage', event => setCoverage(event.detail));
    new ResizeObserver(queue).observe(canvas);
    return { setCoverage };
  };
})();


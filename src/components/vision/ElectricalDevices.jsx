import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import AnimatedTurn from './AnimatedTurn.jsx';
import { CABINET_DIMENSIONS } from './cabinetGeometry.js';

function MeterDisplay({ readingWh, width, height, depth }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#152620';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#c4e4cf';
    context.font = 'bold 48px monospace';
    context.textBaseline = 'middle';
    context.fillText(`${(readingWh / 1000).toFixed(3).replace('.', ',')} кВт·ч`, 20, 42, canvas.width - 40);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [readingWh]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return <group name="cabinet-lighting-meter" position={[0, height * .354, depth * .39]} userData={{ readingWh }}>
    <mesh>
      <boxGeometry args={[width * .7, height * .066, depth * .12]} />
      <meshStandardMaterial color="#cdd4d4" />
    </mesh>
    <mesh position={[0, 0, depth * .065]}>
      <planeGeometry args={[width * .64, height * .05]} />
      <meshBasicMaterial map={texture} color={texture ? '#ffffff' : '#152620'} toneMapped={false} />
    </mesh>
  </group>;
}

function DistributionCabinet({ device, selected, branches, showMeter }) {
  const data=device.type==='data-panel';
  const [width,height,depth]=CABINET_DIMENSIONS[device.type];
  return <>
    <mesh>
      <boxGeometry args={[width,height,depth+.05]}/>
      <meshBasicMaterial transparent opacity={0} depthWrite={false}/>
    </mesh>
    <mesh castShadow position={[0,0,-depth*.12]}>
      <boxGeometry args={[width,height,depth*.76]}/>
      <meshStandardMaterial color={selected?'#d0ab6d':data?'#354254':'#cdd4d4'} roughness={.46}/>
    </mesh>
    <mesh position={[0,0,depth*.29]}>
      <boxGeometry args={[width*.83,height*.79,depth*.07]}/>
      <meshStandardMaterial color={data?'#1b2834':'#485257'} roughness={.48}/>
    </mesh>
    {showMeter && <MeterDisplay readingWh={device.demoLightingWh ?? 0} width={width} height={height} depth={depth} />}
    {branches.slice(0,12).map(({root,circuit},index)=>{
      const x=(-.31+(index%4)*.205)*width;
      const y=(.23-Math.floor(index/4)*.23)*height;
      const closed=data?root.patchDisconnected===true:circuit?.breakerOpen===true;
      return <group key={root.id} position={[x,y,depth*.38]}>
        <mesh>
          <boxGeometry args={[width*.17,height*(data ? .11 : .18),depth*.08]}/>
          <meshStandardMaterial color={data?'#677c89':'#e3e5dd'} roughness={.45}/>
        </mesh>
        {data?<mesh position={[0,0,depth*.07]} userData={{patchPort:root.id,disconnected:closed}}>
          <boxGeometry args={[width*.09,height*.055,depth*.06]}/>
          <meshStandardMaterial color={closed?'#26333d':'#82bf9e'}/>
        </mesh>:<AnimatedTurn angle={closed?Math.PI/4:-Math.PI/4} position={[0,0,depth*.07]} userData={{breaker:root.id,open:closed}}>
          <mesh><boxGeometry args={[width*.105,height*.048,depth*.12]}/><meshStandardMaterial color={circuit?'#38474c':'#8d8d7b'}/></mesh>
        </AnimatedTurn>}
      </group>;
    })}
  </>;
}

export default function ElectricalDevices({
  devices,
  lightingStates = {},
  boards = {},
  selection,
  onSelect,
  showInstallation = false,
}) {
  const meteredLightIds = new Set(devices.filter(device =>
    device.type === 'light' && device.load?.ratedPowerW > 0).map(device => device.id));
  const litSources =
    new Set(
      devices
        .filter(
          device =>
            device.type ===
              'light' &&
            lightingStates[
              device.id
            ]?.on
        )
        .slice(0, 8)
        .map(
          device =>
            device.id
        )
    );

  return (
    <group name="electrical-devices">
      {devices.map(
        device => {
          // Equipment/LED endpoints participate in circuits but are not wall sockets.
          // Their bodies belong to EquipmentScene/BaseboardScene.
          if (device.equipmentId || device.baseboardId || device.virtualEquipmentPort || device.virtualBaseboardPort) {
            if (!showInstallation) return null;
            return <mesh key={device.id} position={device.point}
              userData={{ selectionTarget: { type: 'device', id: device.id, label: device.name } }}
              onClick={event => { event.stopPropagation(); onSelect({ type: 'device', id: device.id }); }}>
              <sphereGeometry args={[.012, 12, 8]} />
              <meshBasicMaterial color="#e3b55f" />
            </mesh>;
          }
          const panel =
            Object.hasOwn(CABINET_DIMENSIONS,device.type);
          const branches = boards[device.id] || [];
          const showMeter = device.type === 'panel' && (device.demoLightingWh !== undefined ||
            branches.some(branch => branch.circuit && branch.routes.some(route => meteredLightIds.has(route.destinationId))));

          const light =
            device.type ===
            'light';

          const junction =
            device.type ===
            'junction';

          const control =
            device.type ===
            'switch';

          const thermostat =
            device.type ===
            'thermostat';

          const on =
            light &&
            Boolean(
              lightingStates[
                device.id
              ]?.on
            );

          const selected =
            selection?.type ===
              'device' &&
            selection.id ===
              device.id;

          return (
            <group
              key={device.id}
              name={device.id}
              userData={{ selectionTarget: { type: 'device', id: device.id, label: device.name } }}
              position={device.point}
              rotation={[
                0,
                device.rotation,
                0,
              ]}
              onClick={
                event => {
                  event.stopPropagation();

                  onSelect({
                    type:
                      'device',
                    id:
                      device.id,
                  });
                }
              }
            >
              {showInstallation && !device.equipmentId && device.mountingBox && (
                <group name="installation-box" position={[0, 0, -.02-device.mountingBox.boxDepthMm/2000]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[device.mountingBox.boxDiameterMm/2000, device.mountingBox.boxDiameterMm/2000, device.mountingBox.boxDepthMm/1000, 32, 1, true]} />
                    <meshStandardMaterial color="#444c55" side={2} roughness={.8} />
                  </mesh>
                  <mesh position={[0, 0, -device.mountingBox.boxDepthMm/2000]}>
                    <circleGeometry args={[device.mountingBox.boxDiameterMm/2000, 32]} />
                    <meshStandardMaterial color="#353b43" side={2} />
                  </mesh>
                </group>
              )}
              {panel?<DistributionCabinet device={device} selected={selected} branches={branches} showMeter={showMeter}/>:<mesh castShadow>
                <boxGeometry
                  args={
                    light
                        ? [
                            .3,
                            .06,
                            .3,
                          ]
                        : junction
                          ? [
                              .16,
                              .16,
                              .08,
                            ]
                          : thermostat
                            ? [
                                .11,
                                .11,
                                .045,
                              ]
                            : [
                                .1,
                                .1,
                                .04,
                              ]
                  }
                />

                <meshStandardMaterial
                  transparent={showInstallation && !light && !panel}
                  opacity={showInstallation && !light && !panel ? .22 : 1}
                  color={
                    selected
                      ? '#e4b967'
                      : on
                        ? '#fff5d2'
                        : thermostat
                          ? '#d9e6e8'
                          : '#d3d9d7'
                  }
                  emissive={
                    on
                      ? '#fff1b0'
                      : '#000000'
                  }
                  emissiveIntensity={
                    on
                      ? 2
                      : 0
                  }
                  roughness={
                    .55
                  }
                />
              </mesh>}

              {!panel && (thermostat ? (
                <>
                  <mesh
                    position={[
                      0,
                      .015,
                      .026,
                    ]}
                  >
                    <boxGeometry
                      args={[
                        .065,
                        .04,
                        .008,
                      ]}
                    />

                    <meshStandardMaterial
                      color="#55747d"
                      emissive="#18333a"
                      emissiveIntensity={
                        .35
                      }
                    />
                  </mesh>

                  <mesh
                    position={[
                      0,
                      -.028,
                      .026,
                    ]}
                  >
                    <circleGeometry
                      args={[
                        .012,
                        12,
                      ]}
                    />

                    <meshStandardMaterial
                      color="#9fb0b4"
                    />
                  </mesh>
                </>
              ) : control ? (
                <mesh
                  position={[
                    0,
                    0,
                    .026,
                  ]}
                  rotation={[
                    device.isOn
                      ? -.16
                      : .16,
                    0,
                    0,
                  ]}
                >
                  <boxGeometry
                    args={[
                      .07,
                      .075,
                      .012,
                    ]}
                  />

                  <meshStandardMaterial
                    color={
                      device.isOn
                        ? '#c9d9cb'
                        : '#73858b'
                    }
                  />
                </mesh>
              ) : device.type==='data-socket' ? (
                <mesh position={[0,0,.022]}><boxGeometry args={[.035,.027,.009]}/><meshStandardMaterial color="#385156"/></mesh>
              ) : light ||
                junction ? null : (
                <>
                  {[
                    -.025,
                    .025,
                  ].map(
                    x => (
                      <mesh
                        key={x}
                        position={[
                          x,
                          0,
                          .022,
                        ]}
                      >
                        <sphereGeometry
                          args={[
                            .012,
                            8,
                            8,
                          ]}
                        />

                        <meshStandardMaterial
                          color="#38474a"
                        />
                      </mesh>
                    )
                  )}
                </>
              ))}

              {litSources.has(
                device.id
              ) && (
                <pointLight
                  position={[
                    0,
                    -.1,
                    0,
                  ]}
                  color="#ffe7b0"
                  intensity={9}
                  distance={5}
                  decay={2}
                />
              )}
            </group>
          );
        }
      )}
    </group>
  );
}

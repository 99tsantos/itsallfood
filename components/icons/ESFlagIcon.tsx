import type { StyleProp, ViewStyle } from "react-native";
import Svg, { G, Path } from "react-native-svg";

type ESFlagIconProps = {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

export default function ESFlagIcon({
  width = 20,
  height = 20,
  style,
}: ESFlagIconProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 640 480" style={style}>
      <Path d="M0 0h640v480H0z" fill="#AA151B" />
      <Path d="M0 120h640v240H0z" fill="#F1BF00" />

      <G transform="translate(145 85)">
        <Path
          d="M160 0c41 0 73 33 73 74v16h-21V74c0-29-23-52-52-52s-52 23-52 52v16H82V74c0-41 32-74 73-74z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.7}
        />

        <Path
          d="M40 116c0-52 38-94 85-94s85 42 85 94v27H40v-27z"
          fill="#ad1519"
          stroke="#000"
          strokeWidth={0.7}
        />

        <Path
          d="M88 34L112 9l24 25h-12v34H100V34H88zm52 0L164 9l24 25h-12v34h-24V34h-12z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.6}
        />

        <Path
          d="M80 122h120v36H80z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M96 166h88v34H96z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M72 160c12-20 30-30 48-30 18 0 36 10 48 30H72z"
          fill="#ad1519"
        />

        <Path
          d="M106 141c11 0 20 9 20 20 0 11-9 20-20 20s-20-9-20-20c0-11 9-20 20-20zm54 0c11 0 20 9 20 20 0 11-9 20-20 20s-20-9-20-20c0-11 9-20 20-20z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M80 186c10 22 30 34 55 34s45-12 55-34H80z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path d="M96 186h88v26H96z" fill="#ad1519" />

        <Path
          d="M115 226h50v18h-50z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M111 227c0-8 10-15 22-15 12 0 22 7 22 15v8h-44v-8z"
          fill="#ad1519"
        />

        <Path
          d="M118 250q18-7 42 0v28h-42z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M74 124c15 12 28 16 46 16 18 0 31-4 46-16"
          fill="none"
          stroke="#000"
          strokeWidth={0.5}
        />
        <Path
          d="M78 104c15 11 27 15 42 15 15 0 27-4 42-15"
          fill="none"
          stroke="#000"
          strokeWidth={0.5}
        />
        <Path d="M94 84h52" fill="none" stroke="#000" strokeWidth={0.5} />
        <Path d="M85 204h90" fill="none" stroke="#000" strokeWidth={0.5} />

        <Path
          d="M73 212h104v18H73z"
          fill="#c8b100"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path
          d="M70 233h110v16H70z"
          fill="#ad1519"
          stroke="#000"
          strokeWidth={0.5}
        />

        <Path d="M40 116h12v54H40zM186 116h12v54h-12z" fill="#ad1519" />
        <Path
          d="M97 236h46v34H97z"
          fill="#ad1519"
          stroke="#000"
          strokeWidth={0.5}
        />

        <G fill="#fff" stroke="#000" strokeWidth={0.35}>
          <Path d="M116 98l8-7 8 7-8 7-8-7z" />
          <Path d="M98 122l6-6 6 6-6 6-6-6zm42 0l6-6 6 6-6 6-6-6z" />
          <Path d="M110 132l8-7 8 7-8 7-8-7zm19 0l8-7 8 7-8 7-8-7z" />
          <Path d="M101 144h18v10H101zm40 0h18v10h-18z" />
        </G>

        <G fill="#058e6e" stroke="#000" strokeWidth={0.4}>
          <Path d="M82 115l14 9-14 8-14-8 14-9zm90 0l14 9-14 8-14-8 14-9z" />
        </G>

        <G fill="#fff" stroke="#000" strokeWidth={0.4}>
          <Path d="M94 95l6 6-6 6-6-6 6-6zm50 0l6 6-6 6-6-6 6-6z" />
        </G>
      </G>
    </Svg>
  );
}

import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

type UKFlagIconProps = {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

export default function UKFlagIcon({
  width = 20,
  height = 20,
  style,
}: UKFlagIconProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 512 512" style={style}>
      <Path d="M0 0h512v512H0z" fill="#012169" />
      <Path
        d="M512 0v64L322 256l190 187v69h-67L254 324 68 512H0v-68l186-187L0 74V0h62l192 188L440 0z"
        fill="#FFF"
      />
      <Path
        d="m184 324 11 34L42 512H0v-3zm124-12 54 8 150 147v45zM512 0 320 196l-4-44L466 0zM0 1l193 189-59-8L0 49z"
        fill="#C8102E"
      />
      <Path d="M176 0v512h160V0zM0 176v160h512V176z" fill="#FFF" />
      <Path d="M0 208v96h512v-96zM208 0v512h96V0z" fill="#C8102E" />
    </Svg>
  );
}

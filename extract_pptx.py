import zipfile
import xml.etree.ElementTree as ET
import sys

def extract_text_from_pptx(pptx_path):
    namespaces = {'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
    text_content = []
    
    with zipfile.ZipFile(pptx_path) as pptx_zip:
        for item in pptx_zip.namelist():
            if item.startswith('ppt/slides/slide') and item.endswith('.xml'):
                with pptx_zip.open(item) as slide_file:
                    tree = ET.parse(slide_file)
                    root = tree.getroot()
                    
                    texts = root.findall('.//a:t', namespaces)
                    slide_text = [t.text for t in texts if t.text]
                    if slide_text:
                        text_content.append(" ".join(slide_text))
                        
    return "\n---\n".join(text_content)

if __name__ == '__main__':
    pptx_path = sys.argv[1]
    print(extract_text_from_pptx(pptx_path))
